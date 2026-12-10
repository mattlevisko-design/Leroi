package com.leroistore.app

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Environment
import android.os.Message
import android.provider.Settings
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.leroistore.app.ui.theme.LeroiAmber
import com.leroistore.app.ui.theme.LeroiBg
import com.leroistore.app.ui.theme.LeroiBlue
import com.leroistore.app.ui.theme.LeroiOrange
import com.leroistore.app.ui.theme.LeroiSurface
import com.leroistore.app.ui.theme.LeroiTextPrimary
import com.leroistore.app.ui.theme.LeroiTextSecondary
import kotlinx.coroutines.delay

private val IN_APP_HOSTS = setOf(
    "leroi-store.ai.studio",
    "pay.optgateway.com",
    "optgateway.com",
    "accounts.google.com",
)

private fun isInAppUrl(url: String): Boolean {
    val host = Uri.parse(url).host?.lowercase() ?: return false
    if (host in IN_APP_HOSTS) return true
    return host.endsWith(".leroi-store.ai.studio") ||
        host.endsWith(".optgateway.com") ||
        host.endsWith(".firebaseapp.com") ||
        host.endsWith(".web.app") ||
        host.endsWith(".google.com") ||
        host.endsWith(".googleapis.com")
}

private fun isNetworkAvailable(context: Context): Boolean {
    val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        ?: return true
    val network = cm.activeNetwork ?: return false
    val capabilities = cm.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}

@SuppressLint("SetJavaScriptEnabled")
private fun configureWebView(
    webView: WebView,
    context: Context,
) {
    val cookieManager = CookieManager.getInstance()
    cookieManager.setAcceptCookie(true)
    cookieManager.setAcceptThirdPartyCookies(webView, true)

    webView.settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        databaseEnabled = true
        useWideViewPort = true
        loadWithOverviewMode = true
        setSupportMultipleWindows(true)
        javaScriptCanOpenWindowsAutomatically = true
        allowFileAccess = true
        allowContentAccess = true
        mediaPlaybackRequiresUserGesture = false
        cacheMode = WebSettings.LOAD_DEFAULT
        mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        userAgentString = userAgentString.replace("; wv", "")
    }

    webView.setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
        try {
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                if (mimetype != null) setMimeType(mimetype)
                val cookies = CookieManager.getInstance().getCookie(url)
                if (!cookies.isNullOrBlank()) addRequestHeader("Cookie", cookies)
                addRequestHeader("User-Agent", userAgent)
                setTitle(URLUtil.guessFileName(url, contentDisposition, mimetype))
                setNotificationVisibility(
                    DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                )
                setDestinationInExternalPublicDir(
                    Environment.DIRECTORY_DOWNLOADS,
                    URLUtil.guessFileName(url, contentDisposition, mimetype)
                )
            }
            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            Toast.makeText(context, "Téléchargement démarré...", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            try {
                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(context, "Impossible d'ouvrir ce téléchargement.", Toast.LENGTH_SHORT).show()
            }
        }
    }
}

private fun openExternalUri(context: Context, uri: Uri) {
    try {
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(context, "Aucune application trouvée pour ouvrir ce lien.", Toast.LENGTH_SHORT).show()
    }
}

@Composable
fun LeroiWebViewScreen(
    storeUrl: String,
    onOpenFileChooser: (ValueCallback<Array<Uri>>, Intent) -> Unit,
    onExitApp: () -> Unit,
) {
    val context = LocalContext.current

    var mainWebView by remember { mutableStateOf<WebView?>(null) }
    var popupWebView by remember { mutableStateOf<WebView?>(null) }
    var loadProgress by remember { mutableIntStateOf(0) }
    var isLoading by remember { mutableStateOf(true) }
    var showSplash by remember { mutableStateOf(true) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var isOfflineError by remember { mutableStateOf(false) }
    var lastBackPressedAt by remember { mutableLongStateOf(0L) }

    // Fail-safe so splash screen always clears even on slow connections
    LaunchedEffect(Unit) {
        delay(4500L)
        showSplash = false
    }

    val reloadPage: () -> Unit = {
        val connected = isNetworkAvailable(context)
        if (!connected) {
            isOfflineError = true
            errorMessage = context.getString(R.string.error_offline_desc)
            showSplash = false
        } else {
            errorMessage = null
            isOfflineError = false
            isLoading = true
            val view = mainWebView
            if (view != null) {
                if (view.url.isNullOrBlank()) {
                    view.loadUrl(storeUrl)
                } else {
                    view.reload()
                }
            }
        }
    }

    BackHandler(enabled = true) {
        val currentPopup = popupWebView
        if (currentPopup != null) {
            if (currentPopup.canGoBack()) {
                currentPopup.goBack()
            } else {
                currentPopup.destroy()
                popupWebView = null
            }
            return@BackHandler
        }

        val view = mainWebView
        if (view != null && view.canGoBack()) {
            errorMessage = null
            isOfflineError = false
            view.goBack()
            return@BackHandler
        }

        val now = System.currentTimeMillis()
        if (now - lastBackPressedAt < 2000L) {
            onExitApp()
        } else {
            lastBackPressedAt = now
            Toast.makeText(
                context,
                context.getString(R.string.back_exit_prompt),
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            popupWebView?.destroy()
            mainWebView?.destroy()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(LeroiBg)
            .systemBarsPadding()
            .imePadding()
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    setBackgroundColor(android.graphics.Color.parseColor("#0B0F1A"))
                    configureWebView(this, ctx)

                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): Boolean {
                            val targetUri = request?.url ?: return false
                            val scheme = targetUri.scheme?.lowercase() ?: ""
                            if (scheme !in setOf("http", "https")) {
                                openExternalUri(ctx, targetUri)
                                return true
                            }
                            if (!isInAppUrl(targetUri.toString())) {
                                openExternalUri(ctx, targetUri)
                                return true
                            }
                            return false
                        }

                        override fun onPageStarted(
                            view: WebView?,
                            url: String?,
                            favicon: android.graphics.Bitmap?
                        ) {
                            isLoading = true
                            errorMessage = null
                            isOfflineError = false
                        }

                        override fun onPageFinished(view: WebView?, url: String?) {
                            isLoading = false
                            showSplash = false
                            CookieManager.getInstance().flush()
                        }

                        override fun onReceivedError(
                            view: WebView?,
                            request: WebResourceRequest?,
                            error: WebResourceError?
                        ) {
                            if (request?.isForMainFrame != true) return
                            isLoading = false
                            showSplash = false
                            val offline = !isNetworkAvailable(ctx)
                            isOfflineError = offline
                            errorMessage = if (offline) {
                                ctx.getString(R.string.error_offline_desc)
                            } else {
                                error?.description?.toString()?.takeIf { it.isNotBlank() }
                                    ?: "Le serveur n'a pas répondu. Vérifiez votre connexion et réessayez."
                            }
                        }

                        override fun onReceivedHttpError(
                            view: WebView?,
                            request: WebResourceRequest?,
                            errorResponse: WebResourceResponse?
                        ) {
                            if (request?.isForMainFrame != true) return
                            val code = errorResponse?.statusCode ?: return
                            if (code >= 500) {
                                isLoading = false
                                showSplash = false
                                isOfflineError = false
                                errorMessage = "Le site est momentanément indisponible (HTTP $code)."
                            }
                        }
                    }

                    webChromeClient = object : WebChromeClient() {
                        override fun onProgressChanged(view: WebView?, newProgress: Int) {
                            loadProgress = newProgress
                            if (newProgress >= 90) {
                                showSplash = false
                            }
                        }

                        override fun onShowFileChooser(
                            webView: WebView?,
                            filePathCallback: ValueCallback<Array<Uri>>?,
                            fileChooserParams: FileChooserParams?
                        ): Boolean {
                            if (filePathCallback == null) return false
                            val intent = try {
                                fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                    addCategory(Intent.CATEGORY_OPENABLE)
                                    type = "*/*"
                                }
                            } catch (_: Exception) {
                                Intent(Intent.ACTION_GET_CONTENT).apply {
                                    addCategory(Intent.CATEGORY_OPENABLE)
                                    type = "*/*"
                                }
                            }
                            onOpenFileChooser(filePathCallback, intent)
                            return true
                        }

                        override fun onCreateWindow(
                            view: WebView?,
                            isDialog: Boolean,
                            isUserGesture: Boolean,
                            resultMsg: Message?
                        ): Boolean {
                            val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                            val dialogWebView = WebView(ctx).apply {
                                layoutParams = ViewGroup.LayoutParams(
                                    ViewGroup.LayoutParams.MATCH_PARENT,
                                    ViewGroup.LayoutParams.MATCH_PARENT
                                )
                                setBackgroundColor(android.graphics.Color.parseColor("#0B0F1A"))
                                configureWebView(this, ctx)
                                webViewClient = object : WebViewClient() {
                                    override fun shouldOverrideUrlLoading(
                                        popup: WebView?,
                                        request: WebResourceRequest?
                                    ): Boolean {
                                        val uri = request?.url ?: return false
                                        val scheme = uri.scheme?.lowercase() ?: ""
                                        if (scheme !in setOf("http", "https")) {
                                            openExternalUri(ctx, uri)
                                            return true
                                        }
                                        // If OPTGateway returns to the main store, update main WebView & close popup
                                        val urlStr = uri.toString()
                                        if (urlStr.startsWith(storeUrl) && urlStr.contains("optgateway_return=1")) {
                                            mainWebView?.loadUrl(urlStr)
                                            popupWebView?.destroy()
                                            popupWebView = null
                                            return true
                                        }
                                        return false
                                    }
                                }
                                webChromeClient = object : WebChromeClient() {
                                    override fun onCloseWindow(window: WebView?) {
                                        popupWebView?.destroy()
                                        popupWebView = null
                                    }
                                }
                            }
                            popupWebView = dialogWebView
                            transport.webView = dialogWebView
                            resultMsg.sendToTarget()
                            return true
                        }
                    }

                    mainWebView = this
                    if (isNetworkAvailable(ctx)) {
                        loadUrl(storeUrl)
                    } else {
                        isLoading = false
                        showSplash = false
                        isOfflineError = true
                        errorMessage = ctx.getString(R.string.error_offline_desc)
                    }
                }
            },
            update = {}
        )

        // Subtle top progress bar during navigation
        if (isLoading && !showSplash && errorMessage == null && loadProgress in 1..99) {
            LinearProgressIndicator(
                progress = { loadProgress / 100f },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
                    .align(Alignment.TopCenter),
                color = LeroiOrange,
                trackColor = LeroiSurface,
            )
        }

        // In-app Modal Window for Firebase Google Sign-In & OPTGateway Checkout
        val activePopup = popupWebView
        if (activePopup != null) {
            Dialog(
                onDismissRequest = {
                    activePopup.destroy()
                    popupWebView = null
                },
                properties = DialogProperties(usePlatformDefaultWidth = false)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(LeroiBg)
                        .systemBarsPadding()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(LeroiSurface)
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "LE ROI STORE · Fenêtre sécurisée",
                            color = LeroiTextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        IconButton(
                            onClick = {
                                activePopup.destroy()
                                popupWebView = null
                            }
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Fermer",
                                tint = LeroiTextPrimary
                            )
                        }
                    }
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { activePopup }
                    )
                }
            }
        }

        // Connection / Page Load Error View
        AnimatedVisibility(
            visible = errorMessage != null,
            enter = fadeIn(),
            exit = fadeOut()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(LeroiBg)
                    .padding(24.dp),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = LeroiSurface,
                    border = BorderStroke(1.dp, Color(0x3394A3B8)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            modifier = Modifier
                                .size(64.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(LeroiOrange.copy(alpha = 0.14f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.WifiOff,
                                contentDescription = null,
                                tint = LeroiOrange,
                                modifier = Modifier.size(32.dp)
                            )
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        Text(
                            text = stringResource(
                                if (isOfflineError) R.string.error_offline_title else R.string.error_load_title
                            ),
                            color = LeroiTextPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center
                        )

                        Spacer(modifier = Modifier.height(8.dp))

                        Text(
                            text = errorMessage ?: "",
                            color = LeroiTextSecondary,
                            fontSize = 14.sp,
                            textAlign = TextAlign.Center,
                            lineHeight = 20.sp
                        )

                        Spacer(modifier = Modifier.height(22.dp))

                        Button(
                            onClick = reloadPage,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = LeroiOrange,
                                contentColor = LeroiBg
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.size(8.dp))
                            Text(
                                text = stringResource(R.string.error_retry),
                                fontWeight = FontWeight.Bold
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        OutlinedButton(
                            onClick = {
                                try {
                                    context.startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS))
                                } catch (_: ActivityNotFoundException) {
                                    context.startActivity(Intent(Settings.ACTION_SETTINGS))
                                }
                            },
                            border = BorderStroke(1.dp, LeroiBlue.copy(alpha = 0.45f)),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = LeroiBlue),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Settings,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.size(8.dp))
                            Text(
                                text = stringResource(R.string.error_network_settings),
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            }
        }

        // Branded Splash Screen with LE ROI STORE Logo
        AnimatedVisibility(
            visible = showSplash,
            enter = fadeIn(),
            exit = fadeOut()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(LeroiBg),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(32.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(26.dp),
                        color = LeroiSurface,
                        border = BorderStroke(1.5.dp, LeroiOrange.copy(alpha = 0.55f)),
                        shadowElevation = 16.dp,
                        modifier = Modifier.size(116.dp)
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.leroi_logo),
                            contentDescription = "Logo LE ROI STORE",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    }

                    Spacer(modifier = Modifier.height(22.dp))

                    Text(
                        text = stringResource(R.string.app_name),
                        color = LeroiTextPrimary,
                        fontSize = 26.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.2.sp
                    )

                    Spacer(modifier = Modifier.height(6.dp))

                    Text(
                        text = stringResource(R.string.splash_subtitle),
                        color = LeroiAmber,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium
                    )

                    Spacer(modifier = Modifier.height(28.dp))

                    CircularProgressIndicator(
                        color = LeroiOrange,
                        trackColor = LeroiSurface,
                        strokeWidth = 3.dp,
                        modifier = Modifier.size(28.dp)
                    )
                }
            }
        }
    }
}
