import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import malha from '../../../tests/fixtures/malha-4x6-60furos.json';
import type { Furo } from '../../core/tipos';
import { ModoAlinhamento } from './ModoAlinhamento';

const furos: Furo[] = malha.furos.map((f) => ({ nome: f.nome, norte: f.norte, leste: f.leste, cota: f.cota }));
// pixels da foto sintética (LEIA-ME): furos 1, 24 e 60
const PX: Record<string, [number, number]> = { '1': [1356.8, 1415.5], '24': [1000, 800], '60': [643.2, 84.5] };

function montar(extra: Partial<Parameters<typeof ModoAlinhamento>[0]> = {}) {
  const aoAplicar = vi.fn();
  const aoCancelar = vi.fn();
  render(
    <ModoAlinhamento href="blob:foto" largura={2000} altura={1500} furos={furos} aoAplicar={aoAplicar} aoCancelar={aoCancelar} {...extra} />,
  );
  return { aoAplicar, aoCancelar };
}

// Em jsdom o quadro não tem tamanho: a tela usa 1 pixel de tela = 1 pixel da foto.
function clicar(x: number, y: number) {
  const foto = screen.getByLabelText(/Foto do drone/);
  const ev = (tipo: string) => new MouseEvent(tipo, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true });
  act(() => void foto.dispatchEvent(ev('pointerdown')));
  act(() => void foto.dispatchEvent(ev('pointerup')));
}

async function ponto(user: ReturnType<typeof userEvent.setup>, n: number, furo: string) {
  const [x, y] = PX[furo];
  clicar(x, y);
  await user.selectOptions(screen.getByLabelText(`Furo do ponto ${n}`), furo);
}

describe('ModoAlinhamento', () => {
  it('com 2 pontos mostra "Ajuste calculado (2 pontos)"; com 3 mostra o RMS; remover recalcula', async () => {
    const user = userEvent.setup();
    montar();
    await ponto(user, 1, '1');
    await ponto(user, 2, '24');
    expect(screen.getByText('Ajuste calculado (2 pontos)')).toBeTruthy();
    await ponto(user, 3, '60');
    expect(screen.getByText(/^Erro médio \(RMS\): \d+,\d{2} m$/)).toBeTruthy();
    expect(screen.getByText(/^Escala: \d+,\d{2} m\/px$/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Remover ponto 3' }));
    expect(screen.getByText('Ajuste calculado (2 pontos)')).toBeTruthy();
    expect(screen.queryByText(/Erro médio/)).toBeNull();
  });

  it('recusa clique a menos de 20 px de outro ponto, com mensagem curta', async () => {
    const user = userEvent.setup();
    montar();
    await ponto(user, 1, '1');
    clicar(1356.8 + 10, 1415.5 + 5);
    expect(screen.queryByLabelText('Furo do ponto 2')).toBeNull();
    expect(screen.getByText(/muito perto/i)).toBeTruthy();
  });

  it('Aplicar fica desabilitado com 1 ponto e entrega os pontos de controle com 2', async () => {
    const user = userEvent.setup();
    const { aoAplicar } = montar();
    const aplicar = screen.getByRole('button', { name: 'Aplicar' }) as HTMLButtonElement;
    expect(aplicar.disabled).toBe(true);
    await ponto(user, 1, '1');
    expect(aplicar.disabled).toBe(true);
    await ponto(user, 2, '60');
    expect(aplicar.disabled).toBe(false);
    await user.click(aplicar);
    expect(aoAplicar).toHaveBeenCalledTimes(1);
    const pontos = aoAplicar.mock.calls[0][0];
    expect(pontos).toHaveLength(2);
    expect(pontos[0]).toMatchObject({ px: 1356.8, py: 1415.5, furo: '1', norte: 8002171.018, leste: 195848.13 });
  });

  it('aceita Norte e Leste digitados no formato brasileiro e mostra erro em número inválido', async () => {
    const user = userEvent.setup();
    montar();
    clicar(100, 100);
    clicar(500, 300);
    await user.type(screen.getByLabelText('Norte do ponto 1'), '8.002.171,018');
    await user.type(screen.getByLabelText('Leste do ponto 1'), '195.848,13');
    await user.type(screen.getByLabelText('Norte do ponto 2'), '8.002.200,5');
    await user.type(screen.getByLabelText('Leste do ponto 2'), 'abc');
    expect(screen.getByText(/Leste do ponto 2: número inválido/i)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Aplicar' }) as HTMLButtonElement).disabled).toBe(true);
    await user.clear(screen.getByLabelText('Leste do ponto 2'));
    await user.type(screen.getByLabelText('Leste do ponto 2'), '195.900,00');
    expect(screen.getByText('Ajuste calculado (2 pontos)')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Aplicar' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('Leste "195.848" (sem vírgula) é ambíguo: a mensagem diz como escrever e o ajuste não é calculado', async () => {
    const user = userEvent.setup();
    montar();
    clicar(100, 100);
    clicar(500, 300);
    await user.type(screen.getByLabelText('Norte do ponto 1'), '8.002.171,018');
    await user.type(screen.getByLabelText('Leste do ponto 1'), '195.848');
    await user.type(screen.getByLabelText('Norte do ponto 2'), '8.002.200,5');
    await user.type(screen.getByLabelText('Leste do ponto 2'), '195.900,00');
    expect(screen.getByText('Leste do ponto 1: "195.848" é ambíguo: escreva 195848 ou 195,848.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Aplicar' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('recusa o mesmo furo em dois pontos, com mensagem específica', async () => {
    const user = userEvent.setup();
    montar();
    await ponto(user, 1, '24');
    clicar(900, 900);
    await user.selectOptions(screen.getByLabelText('Furo do ponto 2'), '24');
    expect(screen.getByText('O furo 24 já está em outro ponto de controle. Escolha outro furo.')).toBeTruthy();
    expect((screen.getByLabelText('Furo do ponto 2') as HTMLSelectElement).value).toBe('');
    expect(screen.queryByText(/Ajuste calculado/)).toBeNull();
  });

  it('mostra erro do ajuste (pontos com as mesmas coordenadas) e Cancelar não aplica nada', async () => {
    const user = userEvent.setup();
    const { aoAplicar, aoCancelar } = montar();
    await ponto(user, 1, '1');
    clicar(900, 900);
    await user.type(screen.getByLabelText('Norte do ponto 2'), '8.002.171,018');
    await user.type(screen.getByLabelText('Leste do ponto 2'), '195.848,13');
    expect(screen.getByText(/mesmas coordenadas/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Aplicar' }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(aoCancelar).toHaveBeenCalled();
    expect(aoAplicar).not.toHaveBeenCalled();
  });
});
