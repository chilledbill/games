using System;
using Godot;

namespace StratosKingdom.Presentation;

/// <summary>Original, synthesized sound cues. Generated once per feedback node, with no external samples.</summary>
internal static class CombatFeedbackAudio
{
    public static AudioStreamWav Create(bool impact, bool finisher, bool guard = false)
    {
        const int sampleRate = 24000;
        float seconds = impact ? (finisher ? 0.24f : 0.14f) : (finisher ? 0.22f : 0.15f);
        byte[] samples = new byte[(int)(sampleRate * seconds) * 2];
        var noise = new Random(713);
        float low = 0.0f;
        float phase = 0.0f;
        for (int index = 0; index < samples.Length / 2; index++)
        {
            float time = index / (float)sampleRate;
            float progress = time / seconds;
            float white = noise.NextSingle() * 2.0f - 1.0f;
            low = Mathf.Lerp(low, white, Mathf.Lerp(0.32f, 0.04f, progress));
            float fade = Mathf.Min(1.0f, progress * 60.0f) * (1.0f - progress);
            float sample;
            if (guard)
            {
                sample = (0.55f * Mathf.Sin(Mathf.Tau * 1420 * time) + 0.2f * Mathf.Sin(Mathf.Tau * 2310 * time))
                    * Mathf.Exp(-5 * progress) * fade;
            }
            else if (impact)
            {
                // A tight broadband crack, descending low body, and a quiet metal overtone.
                phase += Mathf.Tau * (finisher ? 145.0f : 210.0f) * (1.0f - 0.7f * progress) / sampleRate;
                float body = Mathf.Sin(phase) * Mathf.Exp(-progress * 6.0f);
                float crack = white * Mathf.Exp(-progress * 21.0f);
                float ring = Mathf.Sin(Mathf.Tau * 1120.0f * time) * Mathf.Exp(-progress * 9.0f);
                sample = (0.55f * body + 0.48f * crack + 0.16f * ring) * fade;
            }
            else
            {
                float envelope = Mathf.Sin(Mathf.Pi * progress);
                sample = (low + white * 0.16f) * envelope * envelope * fade * (finisher ? 1.3f : 1.0f);
            }

            short pcm = (short)(Mathf.Clamp(sample, -1.0f, 1.0f) * short.MaxValue);
            samples[index * 2] = (byte)pcm;
            samples[index * 2 + 1] = (byte)(pcm >> 8);
        }

        return new AudioStreamWav { Data = samples, Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = sampleRate };
    }
}
