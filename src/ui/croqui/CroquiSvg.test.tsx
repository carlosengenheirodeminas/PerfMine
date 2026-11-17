import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { conferirFuro } from '../../core/conferencia';
import { poligonoAutomatico, folgaPadrao } from '../../geo/poligono';
import { CroquiSvg } from './CroquiSvg';
import type { CroquiProps } from './CroquiSvg';
import { ESTILO_PADRAO } from './estiloCroqui';
import { fogoGabarito, furosGabarito, profundidadesGabarito, tiposGabarito } from './gabaritoParaTeste';

const base: CroquiProps = {
  furos: furosGabarito,
  tipos: tiposGabarito,
  profundidades: profundidadesGabarito,
  poligono: poligonoAutomatico(furosGabarito, folgaPadrao(fogoGabarito.malha)),
  escala: 500,
  areaMm: { largura: 190, altura: 242 },
  estilo: ESTILO_PADRAO,
  grade: true,
  legenda: true,
  modo: 'tela',
};

describe('CroquiSvg', () => {
  it('desenha 34 símbolos (data-furo) e a profundidade 10,9 com o gabarito', () => {
    const { container } = render(<CroquiSvg {...base} />);
    expect(container.querySelectorAll('[data-furo]')).toHaveLength(34);
    expect(container.textContent).toContain('10,9');
  });

  it('teto da grade: passo vindo dos furos (5 m) com janela de ~1,4 km não gera milhares de marcas', () => {
    // Construído sem layoutDoCroqui para a fonte do passo (extensão dos furos, ~5 m) e a janela (escala 1:5000) divergirem.
    const furos = [
      { nome: '1', norte: 8273100, leste: 600000, cota: 300 },
      { nome: '2', norte: 8273103, leste: 600004, cota: 300 },
      { nome: '3', norte: 8273105, leste: 600002, cota: 300 },
    ];
    const { container } = render(
      <CroquiSvg {...base} furos={furos} tipos={tiposGabarito.slice(0, 3)} profundidades={[1, 2, 3]} poligono={[]}
        escala={5000} areaMm={{ largura: 277, altura: 155 }} />,
    );
    // Com o teto: <= 40 x 40 cruzes + <= 2 x 40 marcas de borda (cada uma com texto) -> no máximo 2 x 40 x 40 elementos.
    expect(container.querySelectorAll('.pm-croqui__grade *').length).toBeLessThanOrEqual(2 * 40 * 40);
  });

  it('modo impressão não usa var() nem classes pm-', () => {
    const html = renderToStaticMarkup(<CroquiSvg {...base} modo="impressao" />);
    expect(html).not.toContain('var(');
    expect(html).not.toMatch(/class(Name)?="[^"]*pm-/);
    expect(html).toContain('data-furo');
  });

  it('furo com norte NaN não é desenhado', () => {
    const furos = [...furosGabarito.slice(0, 3), { nome: 'X', norte: NaN, leste: 1, cota: 1 }];
    const { container } = render(
      <CroquiSvg {...base} furos={furos} tipos={tiposGabarito.slice(0, 4)} profundidades={[1, 2, 3, 4]} />,
    );
    expect(container.querySelectorAll('[data-furo]')).toHaveLength(3);
    expect(container.querySelector('[data-furo="X"]')).toBeNull();
  });

  it('com conferência, o furo mostra a letra do status', () => {
    const furos = furosGabarito.slice(0, 2);
    const conferencia = [
      conferirFuro(10.9, 10.9, null, 0.5), // OK
      conferirFuro(10.9, 0, null, 0.5), // não perfurado
    ];
    const { container } = render(
      <CroquiSvg
        {...base}
        furos={furos}
        tipos={tiposGabarito.slice(0, 2)}
        profundidades={[10.9, 10.9]}
        conferencia={conferencia}
      />,
    );
    const letras = [...container.querySelectorAll('[data-furo] text.pm-croqui__status')].map((t) => t.textContent);
    expect(letras).toEqual(['O', 'X']);
  });

  it('sem conferência não há letra de status', () => {
    const { container } = render(<CroquiSvg {...base} />);
    expect(container.querySelector('.pm-croqui__status')).toBeNull();
  });
});
