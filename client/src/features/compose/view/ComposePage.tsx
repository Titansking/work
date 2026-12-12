import { Sparkles } from 'lucide-react';
import { TONES } from '../../posts/model/post.types';
import { Button, Card, ErrorNote, Field, PageHeader, inputClass } from '../../../shared/ui/ui';
import { useComposeViewModel } from '../viewmodel/useComposeViewModel';

export function ComposePage() {
  const vm = useComposeViewModel();
  const { form } = vm;

  return (
    <div className="enter mx-auto max-w-3xl">
      <PageHeader
        title="New post"
        subtitle="Describe the business and what to say. The draft only uses facts you give here, and claims it cannot back up are marked for review."
        action={
          <Button variant="ghost" onClick={vm.fillSample}>
            Fill sample business
          </Button>
        }
      />
      <Card>
        <form
          className="space-y-6 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            vm.submit();
          }}
        >
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Business name">
              <input className={inputClass} value={form.businessName} onChange={(e) => vm.set('businessName', e.target.value)} placeholder="Chai Corner" maxLength={100} />
            </Field>
            <Field label="Target audience">
              <input className={inputClass} value={form.targetAudience} onChange={(e) => vm.set('targetAudience', e.target.value)} placeholder="College students nearby" maxLength={300} />
            </Field>
          </div>
          <Field label="Business details" hint="The only facts the post may use">
            <textarea
              className={`${inputClass} min-h-28 resize-y leading-relaxed`}
              value={form.businessDetails}
              onChange={(e) => vm.set('businessDetails', e.target.value)}
              placeholder="What you sell, where, since when, prices, opening hours, real offers"
              maxLength={2000}
            />
          </Field>
          <Field label="Topic">
            <input className={inputClass} value={form.topic} onChange={(e) => vm.set('topic', e.target.value)} placeholder="Monsoon special menu" maxLength={300} />
          </Field>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <span className="mb-2 block text-sm font-medium">Tone</span>
              <div className="flex flex-wrap gap-2">
                {TONES.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => vm.set('tone', t)}
                    className={`h-8 rounded-lg border px-3 text-sm capitalize transition-colors duration-150 ${
                      form.tone === t ? 'border-pencil bg-pencil-soft text-pencil' : 'border-line-strong text-ink-2 hover:bg-raised'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-2 block text-sm font-medium">Platforms</span>
              <div className="flex gap-2">
                {(['facebook', 'instagram'] as const).map((p) => (
                  <label key={p} className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-line-strong px-3 text-sm capitalize hover:bg-raised">
                    <input type="checkbox" className="accent-[var(--color-pencil)]" checked={form.platforms.includes(p)} onChange={() => vm.togglePlatform(p)} />
                    {p}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <ErrorNote message={vm.error} />

          <div className="flex items-center justify-between gap-4 border-t border-line pt-6">
            <p className="text-xs text-ink-3">Generation, claim review and one revision take about 5 to 10 seconds</p>
            <Button type="submit" variant="primary" busy={vm.busy} disabled={!vm.canSubmit} icon={<Sparkles size={16} strokeWidth={1.5} />}>
              {vm.busy ? 'Writing draft' : 'Generate draft'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
