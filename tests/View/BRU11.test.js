/**
 * @jest-environment jsdom
 */


jest.mock('swiper/react', () => ({
  Swiper: () => null,
  SwiperSlide: () => null,
}));
jest.mock('swiper/modules', () => ({
  Navigation: {},
}));
jest.mock('swiper/css', () => {});
jest.mock('swiper/css/navigation', () => {});


import '@testing-library/jest-dom';

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import DetalleContenido from '../../src/View/DetalleContenido';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { ProveedorCarrito } from '../../src/View/component/Cart';

let prod = '67b72625033f3c28e914d98d';
const baseProducto = {
  _id: prod,
  Nombre: 'Clase de Prueba',
  Descripcion: 'Descripción de la clase',
  Tematica: ['Test'],
  ImagenPortada: '',
  Precio: 0,
  FechaSubida: new Date().toISOString(),
  tipo: 'clase',
  Duracion: 90,
  Plazas: 2
};

let tut = '67b72625088f3c28f914d98d';
const mockTutor = {
  _id: 'tut',
  Nombre: 'Ana',
  Apellidos: 'García'
};

describe('DetalleContenido - Regla de Negocio 11', () => {
  let fetchMock;

  beforeEach(() => {
    // Usuario Cliente
    localStorage.clear();
    localStorage.setItem(
      'userLogueado',
      JSON.stringify({ _id: 'user-2', Tipo: 'Cliente' })
    );

    fetchMock = jest.fn();
    global.fetch = fetchMock;
  });

  afterEach(() => {
    delete global.fetch;
  });

  const renderDetalle = () => {
    return render(
      <SWRConfig value={{ dedupeInterval: 0, provider: () => new Map() }}>
        <ProveedorCarrito>
          <MemoryRouter initialEntries={[`/detalleContenido/${prod}`]}>
            <Route path="/detalleContenido/:id">
              <DetalleContenido />
            </Route>
          </MemoryRouter>
        </ProveedorCarrito>
      </SWRConfig>
    );
  };

  it('muestra "La clase ya ha finalizado" si FechaFin < hoy', async () => {
    //Detalle del producto con FechaFin ayer
    const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000);
    fetchMock
      .mockResolvedValueOnce({ // GET /api/productos/:id
        ok: true,
        json: async () => ({
          producto: { ...baseProducto, FechaFin: ayer, FechaInicio: null },
          tutor: mockTutor,
          resennas: [], rating: 0,
          productosRelacionados: [], sesiones: [], archivos: []
        })
      })
      .mockResolvedValueOnce({ // GET comprobación compra, no comprado
        ok: true,
        json: async () => ({ comprado: false })
      });
      // No se dispara fetch de ventas porque FechaFin < hoy provoca salida

    renderDetalle();

    // Esperamos al mensaje final
    expect(
      await screen.findByText(/La clase ya ha finalizado/)
    ).toBeInTheDocument();

    // No debe haber botón de añadir al carrito
    expect(
      screen.queryByRole('button', { name: /Añadir al carrito/ })
    ).toBeNull();
  });

  it('muestra "No se permiten más inscripciones a esta clase" si FechaInicio < hoy', async () => {
    // Detalle del producto con FechaInicio ayer y sin FechaFin
    const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000);
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          producto: { ...baseProducto, FechaInicio: ayer, FechaFin: null },
          tutor: mockTutor,
          resennas: [], rating: 0,
          productosRelacionados: [], sesiones: [], archivos: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ comprado: false })
      });
      // Tampoco disparará fetch de ventas porque FechaInicio < hoy

    renderDetalle();

    expect(
      await screen.findByText(/No se permiten más inscripciones a esta clase/)
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: /Añadir al carrito/ })
    ).toBeNull();
  });

  it('muestra "Aforo superado" si numVentas ≥ Plazas', async () => {
    //Detalle del producto con Fechas válidas
    let ven1 = '67a72625055f3c28e914d98d';
    let ven2 = '67b72625066f3c28e914d98d';
    const mañana = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          producto: { ...baseProducto, FechaInicio: null, FechaFin: null },
          tutor: mockTutor,
          resennas: [], rating: 0,
          productosRelacionados: [], sesiones: [], archivos: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ comprado: false })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { _id: ven1 }, { _id: ven2 } // 2 ventas = Plazas
        ]
      });

    renderDetalle();

    expect(
      await screen.findByText(/Aforo superado/)
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: /Añadir al carrito/ })
    ).toBeNull();

    // Verificar que la tercera llamada fue a la URL de ventas
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      `http://localhost:8080/api/compras/search/contenido/${prod}`
    );
  });
});