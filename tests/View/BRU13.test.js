/**
 * @jest-environment jsdom
 */

jest.mock('swiper/react', () => ({
  Swiper: () => null,
  SwiperSlide: () => null,
}));
jest.mock('swiper/modules', () => ({
  Pagination: {}, Autoplay: {}
}));
jest.mock('swiper/css', () => {});
jest.mock('swiper/css/navigation', () => {});
jest.mock('sweetalert2', () => ({ fire: jest.fn() }));

import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DetalleContenido from '../../src/View/DetalleContenido';
import { ProveedorCarrito } from '../../src/View/component/Cart';

describe('Regla de Negocio 13: Solo clientes pueden comprar', () => {
  const tutorId = 'tutor-123';
  const prodId = 'prod-456';
  const mockProducto = {
    producto: {
      _id: prodId,
      Nombre: 'Curso de Ejemplo',
      Descripcion: 'Desc',
      Tematica: ['Test'],
      ImagenPortada: '',
      Precio: 99.99,
      FechaSubida: new Date().toISOString(),
      tipo: 'curso',
      Duracion: 45,
      FechaInicio: null,
      FechaFin: null,
      Plazas: null
    },
    tutor: { _id: 'tutor-1', Nombre: 'Ana', Apellidos: 'García' },
    resennas: [],
    rating: 0,
    productosRelacionados: [],
    sesiones: [],
    archivos: []
  };

  beforeAll(() => {
    localStorage.setItem(
      'userLogueado',
      JSON.stringify({ _id: tutorId, Tipo: 'Tutor' })
    );
  });

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockProducto
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('muestra mensaje de crear cuenta de cliente y oculta el botón', async () => {
    render(
      <SWRConfig value={{ dedupeInterval: 0, provider: () => new Map() }}>
        <ProveedorCarrito>
          <MemoryRouter initialEntries={[`/detalleContenido/${prodId}`]}>
            <Route path="/detalleContenido/:id">
              <DetalleContenido />
            </Route>
          </MemoryRouter>
        </ProveedorCarrito>
      </SWRConfig>
    );

    // Espera al mensaje dirigido a tutores
    const mensaje = await screen.findByText(
      /Crea una cuenta de cliente para comprar este producto/i
    );
    expect(mensaje).toBeInTheDocument();

    // Comprueba que no aparece el botón de compra
    expect(
      screen.queryByRole('button', { name: /Añadir al carrito/i })
    ).toBeNull();

    // Verifica llamada a la API de producto
    expect(global.fetch).toHaveBeenCalledWith(
      `http://localhost:8080/api/productos/${prodId}`,
      expect.any(Object)
    );
  });
});