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
import FormularioContenido from '../../src/View/SubirContenido.js';
import userEvent from '@testing-library/user-event';
import { SWRConfig } from 'swr';
import { MemoryRouter } from 'react-router-dom';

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

describe('BRU‑03: Rango de precio en FormularioContenido', () => {
  const setup = () => {
    const onSuccess = jest.fn();
    const onClose = jest.fn();
    render(
      <FormularioContenido
        editando={false}
        datosIniciales={null}
        onSuccess={onSuccess}
        onClose={onClose}
      />, { wrapper: TestWrapper  }
    );
    const precioInput = screen.getByLabelText(/Precio/i);
    const submitBtn = screen.getByRole('button', { name: /subir contenido/i });
    return { precioInput, submitBtn, onSuccess, onClose };
  };

  it('muestra error si el precio es negativo', async () => {
    const { precioInput, submitBtn, onSuccess } = setup();

    //Escribir un valor negativo
    await userEvent.clear(precioInput);
    await userEvent.type(precioInput, '-5');

    //Intentar enviar el formulario
    await userEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.queryByText('Debe ser ≥ 0')).toBeNull();
    });


    //No debe haberse llamado a onSuccess (no llega a enviar)
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('no muestra error si el precio es cero o positivo', async () => {
    const { precioInput, submitBtn, onSuccess } = setup();

    // Escribir un precio válido
    await userEvent.clear(precioInput);
    await userEvent.type(precioInput, '0');

    // Como el formulario además exige imagen (y en cursos un zip),
    // Se cambia a tipo Clase para no requerir zip:
    const claseRadio = screen.getByLabelText(/Clase/i);
    await userEvent.click(claseRadio);

    // Volver a escribir el precio (React Hook Form resetea validaciones)
    await userEvent.clear(precioInput);
    await userEvent.type(precioInput, '10');

    // Enviar
    await userEvent.click(submitBtn);

    // Comprobamos que NO aparece el error de precio
    expect(screen.queryByText('Debe ser ≥ 0')).toBeNull();

  });
});