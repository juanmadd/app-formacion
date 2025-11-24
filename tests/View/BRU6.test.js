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
import { render, screen, fireEvent, waitFor  } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CardCompras from '../../src/View/component/CardCompras';
import { SWRConfig } from 'swr'; 
import Swal from 'sweetalert2';
import { MemoryRouter } from 'react-router-dom';

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem("userLogueado", JSON.stringify({ _id: "user123" }));
});

global.fetch = jest.fn();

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

// Mock para mutateCompras 
const mutateCompras = jest.fn();

test("Escribir reseña en CardCompras y enviar correctamente", async () => {
  const compraMock = {
    _id: "compra1",
    Codigo: "ABC123",
    Id_Contenido: ["prod1"],
    productos: [
      {
        _id: "prod1",
        Nombre: "Curso de React",
        Precio: 10,
        ImagenPortada: "base64imagen",
        tutor: { Usuario: "tutor1" },
      },
    ],
  };

  // Mock de las peticiones al montar el componente
  // fetch es llamado una vez por cada producto en compra.Id_Contenido para obtener reseñas
  // Simulamos que aún no hay reseña creada
  fetch.mockImplementation((url) => {
    if (url.includes("/api/resennas/search/users/")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(null), // No hay reseña todavía
      });
    }
    if (url.includes("/api/resennas")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          _id: "resenna1",
          Id_Usuario: "user123",
          Id_Contenido: "prod1",
          Titulo: "Excelente curso",
          Descripcion: "Muy bueno",
          Valoracion: 5
        })
      });
    }
    return Promise.reject(new Error("Unexpected fetch call"));
  });

  render(<CardCompras compra={compraMock} mutateCompras={mutateCompras} />, { wrapper: TestWrapper });

  // Esperar a que se haya renderizado el botón de "Escribir reseña"
  const botonEscribir = await screen.findByText("Escribir reseña");
  expect(botonEscribir).toBeInTheDocument();

  // Click en "Escribir reseña"
  fireEvent.click(botonEscribir);

  // Completar el formulario
  const tituloInput = await screen.findByLabelText(/Título/i);
  const descripcionInput = await screen.findByLabelText(/Descripción/i);
  const ratingInput = screen.getByLabelText('4 Stars');
  fireEvent.click(ratingInput);

  await userEvent.type(tituloInput, "Excelente curso");
  await userEvent.type(descripcionInput, "Muy bueno");
  fireEvent.change(ratingInput, { target: { value: 4 } });

  // Pulsar en "Subir"
  const botonSubir = screen.getByText("Subir reseña");
  fireEvent.click(botonSubir);

  // Esperar a que se haga el fetch con POST
  await waitFor(() => {
    // Filtrar las llamadas al endpoint de creación de reseñas
    const llamadasPost = fetch.mock.calls.filter(call =>
      call[0] === "http://localhost:8080/api/resennas" && call[1]?.method === "POST"
    );

    expect(llamadasPost.length).toBe(1); // Solo un POST

    const bodyEnviado = JSON.parse(llamadasPost[0][1].body);

    expect(bodyEnviado).toMatchObject({
      Id_Usuario: "user123",
      Id_Contenido: "prod1",
      Titulo: "Excelente curso",
      Descripcion: "Muy bueno",
      Valoracion: 4
    });
  });

  expect(mutateCompras).toHaveBeenCalled();
});