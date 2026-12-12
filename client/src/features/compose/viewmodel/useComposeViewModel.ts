import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { postsApi } from '../../posts/model/posts.api';
import type { GenerateInput, Platform } from '../../posts/model/post.types';

const initial: GenerateInput = {
  businessName: '',
  businessDetails: '',
  topic: '',
  targetAudience: '',
  tone: 'friendly',
  platforms: ['facebook', 'instagram'],
};

export const SAMPLE: GenerateInput = {
  businessName: 'Chai Corner',
  businessDetails:
    'Family-run tea stall in Koregaon Park, Pune, open since 2015. Serves masala chai, ginger chai, bun maska and poha. Open 7am to 11pm daily. Cutting chai costs Rs 20.',
  topic: 'Monsoon evenings: hot ginger chai with bun maska',
  targetAudience: 'College students and young professionals nearby',
  tone: 'friendly',
  platforms: ['facebook', 'instagram'],
};

export function useComposeViewModel() {
  const navigate = useNavigate();
  const [form, setForm] = useState<GenerateInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof GenerateInput>(key: K, value: GenerateInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  const togglePlatform = (p: Platform) =>
    set('platforms', form.platforms.includes(p) ? form.platforms.filter((x) => x !== p) : [...form.platforms, p]);

  const canSubmit =
    form.businessName.trim().length >= 2 &&
    form.businessDetails.trim().length >= 10 &&
    form.topic.trim().length >= 3 &&
    form.targetAudience.trim().length >= 3 &&
    form.platforms.length > 0;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const post = await postsApi.generate(form);
      navigate(`/posts/${post.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return { form, set, togglePlatform, canSubmit, busy, error, submit, fillSample: () => setForm(SAMPLE) };
}
