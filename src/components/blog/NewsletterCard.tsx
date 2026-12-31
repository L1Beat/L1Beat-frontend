import { useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Mail } from 'lucide-react';

/** Sign-up box for the Substack newsletter. */
export function NewsletterCard() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setSubmitting(true);
    setTimeout(() => {
      window.open(
        `https://l1beat.substack.com/subscribe?email=${encodeURIComponent(email)}`,
        '_blank',
      );
      setSubmitted(true);
      setSubmitting(false);
    }, 400);
  };

  if (submitted) {
    return (
      <div className="rounded-md border border-green-500/30 bg-green-500/10 p-5 text-center">
        <div className="w-9 h-9 rounded-full bg-green-500 flex items-center justify-center mx-auto mb-3">
          <Check className="w-4 h-4 text-white" />
        </div>
        <div className="text-sm font-semibold text-foreground mb-1">Thanks for subscribing</div>
        <div className="text-xs text-muted-foreground">
          Finish setup in the new Substack tab.
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-7 h-7 rounded bg-muted flex items-center justify-center">
          <Mail className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <div className="text-[13px] font-semibold text-foreground">Weekly digest</div>
      </div>
      <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
        One short email every Friday with the chart of the week.
      </p>
      <form onSubmit={handleSubmit} className="space-y-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@domain.com"
          required
          className="w-full h-9 px-3 rounded bg-background border border-border text-xs placeholder-muted-foreground focus:outline-none focus:border-foreground/40"
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full h-9 rounded bg-foreground text-background hover:bg-foreground/90 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          {submitting ? 'Subscribing…' : 'Subscribe'}
        </button>
      </form>
    </div>
  );
}
