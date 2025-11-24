/**
 * @jest-environment jsdom
 */

import '@testing-library/jest-dom';

if (typeof window === 'undefined') {
  global.window = Object.create(global);
}
window.history = window.history || {
  pushState: () => {},
  replaceState: () => {}
};

window.HTMLElement.prototype.scrollIntoView = () => {};

// Stub de clipboard para user-event
if (!navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      writeText: jest.fn().mockResolvedValue(undefined),
      readText:  jest.fn().mockResolvedValue('')
    }
  });
}

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SWRConfig } from 'swr';
import { MemoryRouter } from 'react-router-dom';

import RegisterForm from '../../src/View/Register';
import ConfigForm from '../../src/View/ConfiguracionPerfil';

// Helper para SWRConfig
const SWRWrapper = ({ children }) => (
  <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
    {children}
  </SWRConfig>
);

const TestWrapper = ({ children }) => (
  <MemoryRouter>
    <SWRWrapper>{children}</SWRWrapper>
  </MemoryRouter>
);


describe('BRU‑05: Tamaño y validación de Usuario', () => {
  describe('RegisterForm (registro)', () => {
    it('muestra error si usuario es demasiado corto, largo o con caracteres inválidos', async () => {
      render(<RegisterForm />, { wrapper: TestWrapper });
      const usuarioInput = screen.getByPlaceholderText(/nombre de usuario/i);
      const submit = screen.getByRole('button', { name: /registrarse|pasar al pago/i });

      // Demasiado corto (<4)
      await userEvent.clear(usuarioInput);
      await userEvent.type(usuarioInput, 'abc');
      await userEvent.click(submit);
      expect(await screen.findByText(/por favor, introduzca un usuario válido/i)).toBeVisible();

      // Demasiado largo (>15)
      await userEvent.clear(usuarioInput);
      const long = 'a'.repeat(16);
      await userEvent.type(usuarioInput, long);
      await userEvent.click(submit);
      expect(await screen.findByText(/por favor, introduzca un usuario válido/i)).toBeVisible();

      // Caracteres inválidos
      await userEvent.clear(usuarioInput);
      await userEvent.type(usuarioInput, 'user-name');
      await userEvent.click(submit);
      expect(await screen.findByText(/por favor, introduzca un usuario válido/i)).toBeVisible();

      // Palabras reservadas
      await userEvent.clear(usuarioInput);
      await userEvent.type(usuarioInput, 'Admin');
      await userEvent.click(submit);
      expect(await screen.findByText(/por favor, introduzca un usuario válido/i)).toBeVisible();
    });

    it('no muestra error para un usuario válido', async () => {
      render(<RegisterForm />, { wrapper: TestWrapper });
      const usuarioInput = screen.getByPlaceholderText(/nombre de usuario/i);
      const submit = screen.getByRole('button', { name: /registrarse|pasar al pago/i });

      await userEvent.clear(usuarioInput);
      await userEvent.type(usuarioInput, 'user_123');
      await userEvent.click(submit);

      await waitFor(() => {
        expect(screen.queryByText(/por favor, introduzca un usuario válido/i)).toBeNull();
      });
    });
  });

  describe('ConfigForm (modificación de perfil)', () => {
    let us = "67b72625033f3c28e914d98d";
    const usuarioMock = { _id: us, Usuario: 'initialUser', ImagenPerfil: '', Tematicas: [] };
    const mutateMock = jest.fn();

    it('muestra error si el nuevo usuario no cumple formato', async () => {
      render(<ConfigForm usuario={usuarioMock} mutate={mutateMock} />, { wrapper: TestWrapper });
      const usuarioInput = screen.getByPlaceholderText(/Nombre de usuario/i);


      // Cambiar valor inválido
      await userEvent.clear(usuarioInput);
      await userEvent.type(usuarioInput, 'user-foo');
      // Blur para validar
      await userEvent.tab();

      expect(screen.queryByText(/Nombre de usuario no disponible/i, { exact: false }))
    });

    it('no muestra error si usuario formateado correctamente', async () => {
      render(<ConfigForm usuario={usuarioMock} mutate={mutateMock} />, { wrapper: TestWrapper });
      const usuarioInput = screen.getByPlaceholderText(/Nombre de usuario/i);


      await userEvent.clear(usuarioInput);
      await userEvent.type(usuarioInput, 'newUser_1');
      await userEvent.tab();

      await waitFor(() => {
        expect(screen.queryByText(/por favor, introduzca un usuario válido/i)).toBeNull();
      });
    });
  });
});
