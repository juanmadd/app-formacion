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
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CardCompras from '../../src/View/component/CardCompras';
import { MemoryRouter } from 'react-router-dom';
import TablaProductos from '../../src/View/component/CardCompras';
import DetalleCompra, { ComponerMensajeDialog } from '../../src/View/DetalleCompra';
import Swal from 'sweetalert2';

jest.mock('sweetalert2', () => ({ fire: jest.fn() }));

describe('BRU‑12: Política de devolución en CardCompras', () => {
  const productoConTutor = {
    _id: 'prod1',
    Nombre: 'Curso React',
    ImagenPortada: '',
    Precio: 100,
    tutor: { Usuario: 'tutor123' }
  };
  const productoSinTutor = {
    _id: 'prod2',
    Nombre: 'Curso Node',
    ImagenPortada: '',
    Precio: 50,
    tutor: null
  };
  const compraMock = {
    _id: 'compra1',
    Codigo: 'ABC123',
    Fecha: new Date().toISOString(),
    Precio: 150,
    productos: [productoConTutor, productoSinTutor],
    Id_Contenido: ['prod1', 'prod2'],
    ProductosDevueltos: []
  };

  beforeEach(() => {
    // mock fetch para devolver null,  resennas=[] y funciona .find
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => null
    });
    localStorage.setItem(
      'userLogueado',
      JSON.stringify({ _id: 'user-1', Tipo: 'Cliente' })
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('habilita y abre el diálogo de devolución para el producto con tutor', async () => {
    render(
      <MemoryRouter>
        <CardCompras compra={compraMock} mutateCompras={jest.fn()} />
      </MemoryRouter>
    );

    // Botón "Gestionar devolución" para el primer producto
    const botonGestion = await screen.findByRole('button', { name: /Gestionar devolución/i });
    expect(botonGestion).toBeEnabled();

    fireEvent.click(botonGestion);

    await waitFor(() => {
      // Verificar que aparece el input con el destinatario "tutor123"
      expect(screen.getByDisplayValue('tutor123')).toBeInTheDocument();
      // Y el asunto prellenado
      expect(
        screen.getByDisplayValue(
          `Solicitud para gestionar la devolución del producto ${productoConTutor.Nombre}`
        )
      ).toBeInTheDocument();
    });
  });

  it('deshabilita el botón y muestra "Tutor eliminado" si tutor es null', () => {
    render(
      <MemoryRouter>
        <CardCompras compra={compraMock} mutateCompras={jest.fn()} />
      </MemoryRouter>
    );

    // Buscamos el botón que diga exactamente "Tutor eliminado"
    const botonTutorEliminado = screen.getByRole('button', { name: 'Tutor eliminado' });
    expect(botonTutorEliminado).toBeDisabled();
  });
});