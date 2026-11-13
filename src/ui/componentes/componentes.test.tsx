import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Fase } from './Fase';
import { Painel } from './Painel';
import { Selo } from './Selo';
describe('Selo', () => {
  it('mostra o rótulo e tem aria-label', () => {
    render(<Selo status="raso" />);
    const selo = screen.getByLabelText('Status: Raso');
    expect(selo.textContent).toContain('Raso');
    expect(selo.getAttribute('aria-label')).toBe('Status: Raso');
  });

  it('mostra a letra além da cor', () => {
    render(<Selo status="raso" />);
    expect(screen.getByLabelText('Status: Raso').textContent).toContain('R');
  });
});

describe('Campo', () => {
  it('exibe a mensagem de erro e marca aria-invalid', () => {
    render(<Campo rotulo="Cota" erro="Informe um número." />);
    const input = screen.getByLabelText('Cota');
    const msg = screen.getByText('Informe um número.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(msg.id);
  });

  it('sem erro não marca aria-invalid', () => {
    render(<Campo rotulo="Cota" unidade="m" />);
    expect(screen.getByLabelText('Cota').getAttribute('aria-invalid')).not.toBe('true');
  });

  it('associa o rótulo ao input', () => {
    render(<Campo rotulo="Norte" />);
    expect(screen.getByLabelText('Norte').tagName).toBe('INPUT');
  });
});

describe('Botao', () => {
  it('tem type="button" por padrão', () => {
    render(<Botao>Salvar</Botao>);
    expect(screen.getByRole('button', { name: 'Salvar' }).getAttribute('type')).toBe('button');
  });
});

describe('Fase', () => {
  it('fase ativa tem aria-current="step"', () => {
    render(<Fase numero="1-2" titulo="Furos" ativa />);
    expect(screen.getByRole('button').getAttribute('aria-current')).toBe('step');
  });

  it('fase concluída expõe "concluída"', () => {
    render(<Fase numero="1-1" titulo="Dados" concluida />);
    expect(screen.getByLabelText('concluída')).toBeTruthy();
  });
});

describe('Painel', () => {
  it('aplica a classe do grupo', () => {
    render(<Painel titulo="Produção" grupo="producao">x</Painel>);
    expect(screen.getByRole('region', { name: 'Produção' }).classList.contains('pm-painel--producao')).toBe(true);
  });
});
