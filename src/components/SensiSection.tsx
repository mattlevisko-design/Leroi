import React, { useState } from 'react';
import { Crosshair, Sparkles } from 'lucide-react';

interface SensiResult {
  general: number;
  redDot: number;
  x2: number;
  x4: number;
  sniper: number;
  freeLook: number;
  dpi: number;
  fireButton: number;
  tips: string[];
}

const PHONES = ['Samsung Galaxy A14', 'Samsung Galaxy A24', 'Redmi Note 12', 'Tecno Spark 10', 'Infinix Hot 30', 'iPhone 11'];

const FIELDS = [
  { key: 'ram', label: 'Mémoire RAM', options: ['2 Go', '3 Go', '4 Go', '6 Go', '8 Go', '12 Go'] },
  { key: 'fingers', label: 'Prise en main', options: ['2 doigts', '3 doigts', '4 doigts'] },
  { key: 'style', label: 'Style de jeu', options: ['One-Tap Headshot', 'Rush agressif', 'Sniper', 'Polyvalent'] },
  { key: 'weapon', label: 'Arme favorite', options: ['M1887 / Pompe', 'Desert Eagle', 'MP40 / SMG', 'SCAR / AR', 'AWM / Sniper'] },
] as const;

const VALUES: [keyof SensiResult, string][] = [
  ['general', 'Général'], ['redDot', 'Point rouge'], ['x2', 'Lunette x2'],
  ['x4', 'Lunette x4'], ['sniper', 'Sniper'], ['freeLook', 'Caméra libre'],
  ['dpi', 'DPI conseillé'], ['fireButton', 'Bouton de tir (%)'],
];

const TIPS = [
  { tag: 'Visée', title: 'Trouve la bonne taille du bouton de tir', text: 'Un bouton trop grand réduit la distance de glissement utile vers le haut. Entre 44 % et 56 %, tu obtiens généralement le meilleur compromis entre régularité et contrôle du One-Tap.' },
  { tag: 'Déplacement', title: 'Maîtrise le pas latéral avant de déclencher ton tir', text: 'Ne tire jamais en ligne droite immobile. Fais un court déplacement latéral (strafe) pour casser l’aim assist adverse puis arrête-toi brièvement une fraction de seconde pour tirer.' },
  { tag: 'Gloo Wall', title: 'Pose ton mur de glace en position accroupie (Sit-up Gloo)', text: 'Place le bouton Gloo à gauche et le bouton Accroupir à portée du pouce ou de l’index. Tire → glisse vers le bas → accroupis-toi → pose le mur instantanément pour te protéger en duel rapproché.' },
];

const inputClass = 'w-full rounded-xl bg-[#0B0F1A] border border-slate-400/20 px-4 py-3 text-sm';

export const SensiSection: React.FC = () => {
  const [form, setForm] = useState({ phone: PHONES[0], ram: '4 Go', fingers: '2 doigts', style: 'One-Tap Headshot', weapon: 'M1887 / Pompe' });
  const [result, setResult] = useState<SensiResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/sensi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Génération impossible. Réessaie.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      <form onSubmit={generate} className="kg-panel rounded-2xl p-6 space-y-4">
        <h1 className="font-display text-2xl font-bold">Sensibilité IA</h1>
        <p className="text-sm text-slate-400">Renseigne ton téléphone et ton style pour obtenir des réglages de 0 à 200.</p>
        <label className="block space-y-1 text-sm text-slate-400">
          <span>Modèle de téléphone</span>
          <input className={inputClass} list="sensi-phones" required maxLength={60} value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <datalist id="sensi-phones">{PHONES.map((p) => <option key={p} value={p} />)}</datalist>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FIELDS.map((f) => (
            <label key={f.key} className="block space-y-1 text-sm text-slate-400">
              <span>{f.label}</span>
              <select className={inputClass} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}>
                {f.options.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          ))}
        </div>
        <button type="submit" disabled={loading} className="kg-btn-primary w-full inline-flex justify-center items-center gap-2 py-3 text-sm cursor-pointer">
          <Sparkles className="w-4 h-4" />
          {loading ? 'Calcul en cours…' : 'Générer ma sensibilité'}
        </button>
        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      </form>

      <div className="kg-panel rounded-2xl p-6 text-center space-y-4" aria-live="polite">
        {result ? (
          <>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {VALUES.map(([key, label]) => (
                <div key={key} className="rounded-xl border border-slate-400/20 p-3">
                  <dt className="text-xs text-slate-400">{label}</dt>
                  <dd className="font-mono-num text-xl font-bold text-[#38BDF8]">{result[key] as number}</dd>
                </div>
              ))}
            </dl>
            <ul className="text-left text-sm space-y-2">{result.tips.map((t) => <li key={t}>• {t}</li>)}</ul>
          </>
        ) : (
          <>
            <Crosshair className="w-10 h-10 mx-auto text-[#38BDF8]" />
            <h2 className="font-display text-lg font-semibold">Tes réglages apparaîtront ici</h2>
            <p className="text-sm text-slate-400">L’IA calcule tes 6 valeurs Free Fire (Général, Point rouge, x2, x4, Sniper, Caméra libre), le DPI conseillé, la taille idéale du bouton de tir et des conseils adaptés.</p>
          </>
        )}
      </div>

      {TIPS.map((t) => (
        <article key={t.tag} className="kg-panel rounded-2xl p-6 space-y-2">
          <p className="text-sm text-[#38BDF8]">{t.tag}</p>
          <h3 className="font-display text-lg font-semibold">{t.title}</h3>
          <p className="text-sm text-slate-300">{t.text}</p>
        </article>
      ))}
    </section>
  );
};
