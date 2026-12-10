# Keep WebView JavaScript interfaces and Compose reflection hooks safe
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
