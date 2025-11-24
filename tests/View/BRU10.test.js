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
import { SWRConfig } from 'swr';
import { MemoryRouter, Route } from 'react-router-dom';
import DetalleContenido from '../../src/View/DetalleContenido';
import { ProveedorCarrito } from '../../src/View/component/Cart';

const mockProducto = {
  _id: 'prod-123',
  Nombre: 'Curso de Prueba',
  Descripcion: 'Descripción del curso',
  Tematica: ['Test'],
  ImagenPortada: '',
  Precio: 49.99,
  FechaSubida: new Date().toISOString(),
  tipo: 'curso',
  Duracion: 120,
  FechaInicio: null,
  FechaFin: null,
  Plazas: null
};

const mockTutor = {
  _id: 'tutor-1',
  Nombre: 'Juan',
  Apellidos: 'Pérez'
};

describe('DetalleContenido - Regla de Negocio 10', () => {
  let fetchMock;

  beforeEach(() => {
    // Configurar el usuario “Cliente” en localStorage
    localStorage.clear();
    localStorage.setItem(
      'userLogueado',
      JSON.stringify({ _id: 'user-1', Tipo: 'Cliente' })
    );

    // Mock de global.fetch para las dos llamadas
    fetchMock = jest.fn()
      //Petición de datos del producto
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          producto: mockProducto,
          tutor: mockTutor,
          resennas: [],
          rating: 0,
          productosRelacionados: [],
          sesiones: [],
          archivos: []
        })
      })
      //Petición de comprobación de compra
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ comprado: true, compraId: 'compra-789' })
      });

    global.fetch = fetchMock;
  });

  afterEach(() => {
    delete global.fetch;
  });

  it('muestra mensaje de ya comprado y oculta el botón cuando comprado=true', async () => {
    render(
      <SWRConfig value={{ dedupeInterval: 0, provider: () => new Map() }}>
        <ProveedorCarrito>
          <MemoryRouter initialEntries={['/detalleContenido/prod-123']}>
            <Route path="/detalleContenido/:id">
              <DetalleContenido />
            </Route>
          </MemoryRouter>
        </ProveedorCarrito>
      </SWRConfig>
    );

    // Esperar al mensaje final
    const mensaje = await screen.findByText(/Ya has comprado este contenido\./);
    expect(mensaje).toBeInTheDocument();

    // El enlace al detalle de la compra
    const enlace = screen.getByRole('link', {
      name: /Haz clic aquí para ver el producto/
    });
    expect(enlace).toHaveAttribute('href', '/compra/exitosa/compra-789');

    // No debe aparecer el botón "Añadir al carrito"
    expect(
      screen.queryByRole('button', { name: /Añadir al carrito/ })
    ).toBeNull();

    // Verificamos que fetch recibió las URLs correctas
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8080/api/productos/prod-123',
      expect.any(Object)
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8080/api/compras/search/compra/user-1/prod-123'
    );
  });
});