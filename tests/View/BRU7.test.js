/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SWRConfig } from 'swr';
import { MemoryRouter } from 'react-router-dom';
import AdminPagina from '../../src/View/Administracion';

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

describe('BRU-07: Admin no puede editar', () => {
  it('AdminPagina no debe renderizar ningún botón de editar', () => {
    render(<AdminPagina />, { wrapper: TestWrapper });

    const botonesEditar = screen.queryAllByRole('button', { name: /editar/i });
    expect(botonesEditar.length).toBe(0);
  });
});
