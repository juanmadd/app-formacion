/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';

jest.mock('swiper/react', () => ({
  Swiper: () => null,
  SwiperSlide: () => null,
}));
jest.mock('swiper/modules', () => ({
  Navigation: {},
}));
jest.mock('swiper/css', () => {});
jest.mock('swiper/css/navigation', () => {});

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@testing-library/jest-dom';
import ConfigForm from '../../src/View/ConfiguracionPerfil';
import DetalleCompra from '../../src/View/DetalleCompra';
import { ComponerMensajeDialog }  from '../../src/View/Mensajes';
import { SWRConfig } from 'swr';
import useSWR from 'swr';
jest.mock('swr');
import { ProveedorCarrito } from '../../src/View/component/Cart';

const SWRWrapper = ({ children }) => (
  <SWRConfig value={{ dedupingInterval: 0, provider: () => new Map() }}>
    {children}
  </SWRConfig>
);

//No se pueden editar algunos campos de datos personales
test('BRU‑09a: no hay campos editables para algunos datos personales', () => {
  render(
    <SWRConfig value={{ dedupeInterval: 0, provider: () => new Map() }}>
      <ProveedorCarrito>
        <ConfigForm
          usuario={{
            _id: 'u1',
            Nombre: 'Juan',
            Apellidos: 'Pérez',
            Correo: 'a@b.com',
            FechaNacimiento: '1990-01-01',
            Tipo: 'Cliente',
            FechaCreacion: '2023-01-01',
            Usuario: 'juancito',
            ImagenPerfil: '',
            Tematicas: []
          }}
          mutate={jest.fn()}
        />
      </ProveedorCarrito>
    </SWRConfig>
  );

  expect(screen.queryByLabelText(/Nombre/i)).toBeNull();
  expect(screen.queryByLabelText(/Apellidos/i)).toBeNull();
  expect(screen.queryByLabelText(/Correo|Email/i)).toBeNull();
  expect(screen.queryByLabelText(/Fecha de nacimiento/i)).toBeNull();
  expect(screen.queryByText(/Tipo de usuario/i)).toBeNull();
  expect(screen.queryByText(/Fecha de creación/i)).toBeNull();
});

// No se pueden modificar datos de atributos de compras
test('BRU‑09b: no hay controles para modificar atributos de compra', async () => {
  // Mock useSWR dentro de DetalleCompra
  useSWR.mockReturnValue({
    data: {
      Codigo: '1000',
      Fecha: '2025-07-18T12:00:00Z',
      Precio: 99.99,
      Id_Contenido: ['prod-1'],
      Id_Usuario: 'u1',
    },
    error: null,
    mutate: jest.fn(),
  });

  render(
    <SWRConfig value={{ dedupeInterval: 0, provider: () => new Map() }}>
      <ProveedorCarrito>
        <MemoryRouter initialEntries={['/detallesCompra/xyz']}>
          <Routes>
            <Route path="/detallesCompra/:id" element={<DetalleCompra />} />
          </Routes>
        </MemoryRouter>
      </ProveedorCarrito>
    </SWRConfig>
  );

  // No debe aparecer input de Precio ni Fecha, ni botón de editar/guardar
  expect(screen.queryByRole('textbox', { name: /Precio/i })).toBeNull();
  expect(screen.queryByRole('textbox', { name: /Fecha/i })).toBeNull();
  expect(screen.queryByRole('button', { name: /Guardar cambios|Editar/i })).toBeNull();
});

// No se pueden editar atributos de mensajes
test('BRU‑09c: no hay controles editables de ni fecha en ComponerMensajeDialog', () => {
  render(
    <ComponerMensajeDialog
      abierto={true}
      inicial={{
        Destinatarios: 'u2',
        Asunto: 'Original',
        Contenido: 'Hola',
        Fecha: '2025-01-01T00:00:00Z',
      }}
      onClose={() => {}}
    />
  );

  // No debe haber input para la fecha
  expect(screen.queryByRole('textbox', { name: /Fecha de envío/i })).toBeNull();
});