/// <reference lib="dom" />
import type { Page } from '@playwright/test';

/**
 * Espera as fontes do app (Atkinson Hyperlegible Next e Press Start 2P) estarem carregadas.
 * Medidas em ch e o measureText dependem da fonte real; com a fonte reserva os números enganam.
 */
export async function aguardarFontes(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.all(
      ['400 15px "Atkinson Hyperlegible Next"', '600 13px "Atkinson Hyperlegible Next"', '700 15px "Atkinson Hyperlegible Next"', '400 12px "Press Start 2P"'].map((f) =>
        document.fonts.load(f),
      ),
    );
    await document.fonts.ready;
  });
}
