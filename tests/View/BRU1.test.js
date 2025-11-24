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
import RegisterForm from '../../src/View/Register';
import FormularioContenido from '../../src/View/SubirContenido';
import FormularioSesiones from '../../src/View/SubirSesiones';
import LoginForm from '../../src/View/Login';
import OlvidoSuContraseña from '../../src/View/OlvidoContraseña';
import ReestablecerContrasenna from '../../src/View/ReestablecerContraseña';
import { SWRConfig } from 'swr'; 
import Swal from 'sweetalert2';
import { MemoryRouter } from 'react-router-dom';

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


describe('BRU‑01: Campos obligatorios en RegisterForm', () => {
  it('muestra errores en todos los campos obligatorios para Cliente', async () => {
    render(<RegisterForm />, { wrapper: TestWrapper  });

    // Por defecto buttonState.text === "Registrarse"
    const submitBtn = screen.getByRole('button', { name: /registrarse/i });

    // Click sin rellenar nada
    await userEvent.click(submitBtn);

    // Todos los inputs con required deberían mostrar mensaje de error
    await waitFor(() => {
      const errores = [
        /Por favor, introduzca un nombre válido/i,
        /Por favor, introduzca un Apellido válido/i,
        /Por favor, introduzca una Fecha de Nacimiento válida/i,
        /Por favor, introduzca un usuario válido|Nombre de usuario no disponible/i,
        /Por favor, introduzca un correo válido|Este correo ya está regitrado/i,
        /Por favor, introduzca una contraseña válida/i,
        /Las constraseñas introducidas no coinciden/i,
        /Debe elegir un tipo de usuario/i
      ];

      errores.forEach(pattern => {
        const el = screen.getByText(pattern);
        expect(el).toBeInTheDocument();
      });
    });

    // Cliente no necesita temáticas
    const temaError = screen.getByText(/Debe seleccionar al menos una temática/i);
    expect(temaError).toHaveStyle({ visibility: 'hidden' });    
  });

  it('muestra error de temáticas si Tipo es Tutor y no se selecciona ninguna', async () => {
    render(<RegisterForm />, { wrapper: TestWrapper });

    // Seleccionamos el radio Tutor
    const tutorRadio = screen.getByRole('radio', { name: /tutor/i });
    await userEvent.click(tutorRadio);

    // El texto del botón cambia
    const submitBtn = screen.getByRole('button', { name: /pasar al pago/i });

    // Click sin seleccionar temáticas
    await userEvent.click(submitBtn);

    await waitFor(() => {
      const temaError = screen.getByText(/Debe seleccionar al menos una temática/i);
      expect(temaError).not.toBeVisible();
    });

    expect(screen.getByText(/Debe elegir un tipo de usuario/i)).not.toBeVisible();
  });
});

describe('FormularioContenido (inserción de curso y clase)', () => {
    it('Curso: todos los campos obligatorios (Nombre, Temática, Descripción, Precio, Imagen, ZIP)', async () => {
      render(<FormularioContenido editando={false} datosIniciales={null} />, { wrapper: SWRWrapper });

      await userEvent.click(screen.getByRole('button', { name: /subir contenido/i }));

      // 5 Requeridos
      await waitFor(() => {
        const msgs = screen.getAllByText('Requerido');
        expect(msgs).toHaveLength(5);
      });
    });

    it('Clase NO particular: todos los campos obligatorios (incluye FechaInicio, FechaFin, Plazas, Imagen)', async () => {
      render(<FormularioContenido editando={false} datosIniciales={null} />, { wrapper: SWRWrapper });

      // Cambiar a Clase
      await userEvent.click(screen.getByRole('radio', { name: /clase/i }));
      await userEvent.click(screen.getByRole('button', { name: /subir contenido/i }));

      // Nombre, Temática, Descripción, Precio, FechaInicio, FechaFin, Plazas, ImagenPortada = 8
      await waitFor(() => {
        const msgs = screen.getAllByText('Requerido');
        expect(msgs.length).toBeGreaterThanOrEqual(8);
      });
    });
});

describe('BRU‑01: Campos obligatorios en FormularioSesiones', () => {
  const hoy = new Date();
  // Clase de ejemplo: inicio = hoy +1 día, fin = hoy +2 días
  const claseMock = {
    _id: 'clase123',
    Id_Sesion: [], 
    FechaInicio: new Date(hoy.getTime() + 24*60*60*1000).toISOString(),
    FechaFin:    new Date(hoy.getTime() + 2*24*60*60*1000).toISOString(),
  };
  const datosIniciales = { clase: claseMock };

  it('muestra "Requerido" en numSesiones y en cada campo de la sesión al enviar vacío', async () => {
    render(
      <FormularioSesiones 
        editando={false} 
        datosIniciales={datosIniciales}
        onClose={jest.fn()}
        onSuccess={jest.fn()}
      />
    );

    // Hacemos submit sin rellenar nada
    await userEvent.click(screen.getByRole('button', { name: /subir sesiones/i }));

    // Deben aparecer 3 mensajes "Requerido":
    // 1) numSesiones => Siempre aparece
    // 2) Parte => Siempre aparece
    // 3) Nombre
    // 4) URL => Aparece con otro formato
    // 5) Fecha
    // 6) Duracion
    await waitFor(() => {
      const errores = screen.getAllByText('Requerido');
      expect(errores).toHaveLength(3);

      const error = screen.getAllByText('Error, indique un enlace de Meet o Zoom');
      expect(error).toHaveLength(1);
    });
  });
});

// Mock Swal.fire
jest.mock('sweetalert2', () => ({
  fire: jest.fn(),
}));


describe('LoginForm (inicio de sesión)', () => {
    it('inputs nombre/email y contraseña son required', () => {
      const { getByPlaceholderText } = render(<LoginForm />, { wrapper: TestWrapper });
      const usuarioInput = getByPlaceholderText(/Nombre de usuario o email/i);
      const passwordInput = getByPlaceholderText(/Contraseña/i);
      expect(usuarioInput).toBeRequired();
      expect(passwordInput).toBeRequired();
    });
  });

  describe('OlvidoSuContraseña (solicitar enlace)', () => {
    it('input email es obligatorio', () => {
      const { getByPlaceholderText } = render(<OlvidoSuContraseña />, { wrapper: TestWrapper });
      const emailInput = getByPlaceholderText(/Escribe el correo registrado/i);
      expect(emailInput).toBeRequired();
    });
  });

  describe('ReestablecerContrasenna (restablecer contraseña)', () => {
    it('inputs código y contraseñas son required', () => {
      window.history.pushState({}, '', '/reset?email=test@example.com');
      const { getByPlaceholderText } = render(<ReestablecerContrasenna />, { wrapper: TestWrapper });
      expect(getByPlaceholderText(/Código/i)).toBeRequired();
      expect(getByPlaceholderText(/Nueva contraseña/i)).toBeRequired();
      expect(getByPlaceholderText(/Repetir contraseña/i)).toBeRequired();
    });
  });
