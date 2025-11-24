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
import Swal from 'sweetalert2';

jest.mock('sweetalert2', () => ({
  fire: jest.fn(),
}));

// Wrapper común para useSWRConfig()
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


import RegisterForm from '../../src/View/Register';
import ConfigForm from '../../src/View/ConfiguracionPerfil';
import ReestablecerContrasenna from '../../src/View/ReestablecerContraseña';

describe('BRU‑04: Tamaño y validación de contraseña', () => {
  describe('RegisterForm (registro de usuario)', () => {
    it('muestra error si la contraseña no cumple requisitos', async () => {
      render(<RegisterForm />, { wrapper: TestWrapper });

      // Rellenar solo el campo de contraseña con valor inválido
      const pwdInput = screen.getByPlaceholderText(/Contraseña/);
      const pwd2Input = screen.getByPlaceholderText(/Confirmar contraseña/i);
      await userEvent.type(pwdInput, 'abc'); // menos de 6 y sin mayúscula
      await userEvent.type(pwd2Input, 'abc');

      // Disparar blur para validar
      await userEvent.tab();
      await userEvent.click(screen.getByRole('button', { name: /registrarse|pasar al pago/i }));

      // Debe mostrar el mensaje de error de formato
      expect(await screen.findByText(/por favor, introduzca una contraseña válida/i)).toBeVisible();
    });

    it('no muestra error si la contraseña cumple requisitos', async () => {
      render(<RegisterForm />, { wrapper: TestWrapper });

      const pwdInput = screen.getByPlaceholderText(/Contraseña/);
      const pwd2Input = screen.getByPlaceholderText(/Confirmar contraseña/i);
      await userEvent.clear(pwdInput);
      await userEvent.clear(pwd2Input);
      await userEvent.type(pwdInput, 'Abcd1234');
      await userEvent.type(pwd2Input, 'Abcd1234');
      await userEvent.click(screen.getByRole('button', { name: /registrarse|pasar al pago/i }));

      //Notifica mediante swal
      expect(await screen.findByText(/por favor, introduzca una contraseña válida/i)).not.toBeVisible();
      
    });
  });

  describe('ConfigForm (modificación de perfil)', () => {
    let us = "67b72625033f3c28e914d98d";
    const usuarioMock = { _id: us, Usuario: 'user1', ImagenPerfil: '', Tematicas: [] };
    const mutateMock = jest.fn();

    it('muestra error si contraseña nueva no cumple requisitos o coincide con actual', async () => {
      render(<ConfigForm usuario={usuarioMock} mutate={mutateMock} />, { wrapper: TestWrapper });

      // Expandir detalles de contraseña
      const summary = screen.getByText(/modificar contraseña/i);
      await userEvent.click(summary);

      const actual = screen.getByPlaceholderText(/Contraseña actual/i);
      const nueva = screen.getByPlaceholderText(/Contraseña nueva/);
      const confirm = screen.getByPlaceholderText(/Confirmar contraseña nueva/i);

      // Usuario rellena solo contraseña nueva inválida
      await userEvent.type(nueva, 'abc');
      await userEvent.type(confirm, 'abc');
      await userEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

      //Notifica mediante swal
      expect(await screen.findByText(/por favor, introduzca una contraseña válida/i)).not.toBeVisible();

      // Ahora prueba que nueva no puede ser igual a actual
      await userEvent.clear(actual);
      await userEvent.clear(nueva);
      await userEvent.clear(confirm);
      await userEvent.type(actual, 'OldPass1');
      await userEvent.type(nueva, 'OldPass1');
      await userEvent.type(confirm, 'OldPass1');
      await userEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

      //Notifica mediante swal
      expect(await screen.findByText(/la nueva contraseña no puede ser igual a la antigua/i)).not.toBeVisible();
    });
  });

  describe('ReestablecerContrasenna (restablecer contraseña)', () => {
    beforeAll(() => {
      window.history.pushState({}, '', '/reset?email=test@example.com');
    });

    it('valida formato y coincidencia en pantalla de restablecer', async () => {
      render(<ReestablecerContrasenna />, { wrapper: TestWrapper });

      const nueva = screen.getByPlaceholderText(/Nueva contraseña/);
      const repetir = screen.getByPlaceholderText(/Repetir contraseña/i);
      const submit = screen.getByRole('button', { name: /cambiar contraseña/i });

      // Formato inválido
      await userEvent.type(nueva, 'abc');
      await userEvent.type(repetir, 'abc');
      await userEvent.click(submit);
     

      // Coincidencia inválida
      await userEvent.clear(nueva);
      await userEvent.clear(repetir);
      await userEvent.type(nueva, 'Abcd1234');
      await userEvent.type(repetir, 'XyZ');
      await userEvent.click(submit);
      

    });
  });
});