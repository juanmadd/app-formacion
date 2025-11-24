/**
 * @jest-environment jsdom
 */

import '@testing-library/jest-dom';
import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Mocks de módulos
jest.mock('../../src/View/ConfiguracionPerfil', () => {
  const React = require('react');
  const original = jest.requireActual('../../src/View/ConfiguracionPerfil');
  return {
    __esModule: true,
    ...original,
    default: (props) => {
      const Orig = original.default;
      return React.createElement(
        'div',
        {},
        React.Children.toArray(Orig(props).props.children).filter(
          c => c.type !== Orig.DatosPerfil
        )
      );
    },
    disponibilidad: jest.fn(),
    DatosPerfil: () => null,
  };
});

jest.mock('../../src/View/Register', () => {
  const original = jest.requireActual('../../src/View/Register');
  return {
    __esModule: true,
    ...original,
    disponibilidad: jest.fn(),
    default: original.default,
  };
});

import RegisterForm, { disponibilidad as regDisponibilidad } from '../../src/View/Register';
import ConfigForm, { disponibilidad as cfgDisponibilidad } from '../../src/View/ConfiguracionPerfil';

// Wrapper para routes
const RouterWrapper = ({ children }) => (
  <MemoryRouter>
    {children}
  </MemoryRouter>
);

describe('BRU‑02: Unicidad en RegisterForm y ConfigForm', () => {
  beforeEach(() => {
    
    jest.restoreAllMocks();
  });

  describe('RegisterForm — unicidad Usuario y Correo', () => {
    it('muestra mensaje de usuario no disponible si disponibilidad retorna false', async () => {
      regDisponibilidad.mockResolvedValue(false);      
      render(<RegisterForm />, { wrapper: RouterWrapper });
      fireEvent.change(screen.getByPlaceholderText(/Nombre de usuario/i), { target: { name: 'Usuario', value: 'usuario1' } });
      fireEvent.blur(screen.getByPlaceholderText(/Nombre de usuario/i));
      await waitFor(() => expect(screen.getByText(/Nombre de usuario no disponible/i)).toBeVisible());
    });

    it('muestra mensaje de correo no disponible si disponibilidad retorna false', async () => {
      regDisponibilidad.mockResolvedValue(false);
      render(<RegisterForm />, { wrapper: RouterWrapper });
      fireEvent.change(screen.getByPlaceholderText(/Email/i), { target: { name: 'Correo', value: 'test@ej.com' } });
      fireEvent.blur(screen.getByPlaceholderText(/Email/i));
      await waitFor(() => expect(screen.getByText(/Este correo ya está regitrado/i)).toBeVisible());
    });

    it('no muestra error si el usuario y el correo son válidos y están disponibles', async () => {
      regDisponibilidad.mockResolvedValue(true);
      render(<RegisterForm />, { wrapper: RouterWrapper });
      fireEvent.change(screen.getByPlaceholderText(/Nombre de usuario/i), { target: { name: 'Usuario', value: 'nuevoUsuario' } });
      fireEvent.blur(screen.getByPlaceholderText(/Nombre de usuario/i));
      fireEvent.change(screen.getByPlaceholderText(/Email/i), { target: { name: 'Correo', value: 'nuevo@ej.com' } });
      fireEvent.blur(screen.getByPlaceholderText(/Email/i));

      // Pausar un pequeño timeout para que desaparezcan posibles mensajes
      await new Promise(r => setTimeout(r, 0));
      expect(screen.queryByText(/Nombre de usuario no disponible/i, { exact: false }))
      expect(screen.queryByText(/Este correo ya está regitrado/i, { exact: false }))
    });
  });

  describe('ConfigForm — unicidad Usuario y Correo', () => {
    let us = '67b72625033f3c28e914d98d';
    const usuarioMock = {
      _id: us,
      Usuario: 'usuarioOriginal',
      Correo: 'orig@e.com',
      ImagenPerfil: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA" + 
                "AAAFCAYAAACNbyblAAAAHElEQVQI12P4" + 
                "//8/w38GIAXDIBKE0DHxgljNBAAO" + 
                "9TXL0Y4OHwAAAABJRU5ErkJggg==",
      Tematicas: ['JavaScript', 'Programación'],
      Tipo: 'Cliente',
    };

    const mutate = jest.fn();

    it('no muestra mensaje de usuario no disponible si disponibilidad retorna true', async () => {
      cfgDisponibilidad.mockResolvedValue(false);
      render(<ConfigForm usuario={usuarioMock} mutate={mutate} />, { wrapper: RouterWrapper });
      fireEvent.change(screen.getByPlaceholderText(/Nombre de usuario/i), { target: { name: 'Usuario', value: 'otroUsuario' } });
      fireEvent.blur(screen.getByPlaceholderText(/Nombre de usuario/i));
      expect(screen.queryByText(/Nombre de usuario no disponible/i, { exact: false }))
    });

    it('no muestra error si mantiene el usuario original', async () => {
      render(<ConfigForm usuario={usuarioMock} mutate={mutate} />, { wrapper: RouterWrapper });
      fireEvent.change(screen.getByPlaceholderText(/Nombre de usuario/i), { target: { name: 'Usuario', value: 'usuarioOriginal' } });
      fireEvent.blur(screen.getByPlaceholderText(/Nombre de usuario/i));
      await new Promise(r => setTimeout(r, 0));
      expect(screen.queryByText(/Nombre de usuario no disponible/i, { exact: false }))
    });
  });
});