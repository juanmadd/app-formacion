/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';

jest.mock('../../src/resources/images/slide1.PNG', () => '');
jest.mock('../../src/resources/images/slide2.PNG', () => '');
jest.mock('../../src/resources/images/LogoAppDarkMode.png', () => '');
jest.mock('../../src/resources/images/LogoAppLightMode.png', () => '');

//Mockear jQuery:
jest.mock('jquery', () => ({
  default: {
    ajax: jest.fn(),
  },
}));

jest.mock('swiper/react', () => ({
  Swiper: () => null,
  SwiperSlide: () => null,
}));
jest.mock('swiper/modules', () => ({
  Navigation: {},
}));
jest.mock('swiper/css', () => {});
jest.mock('swiper/css/navigation', () => {});

jest.mock('../../src/View/component/Cart', () => ({
  ProveedorCarrito: ({ children }) => <>{children}</>,
  useCarrito: () => ({ carrito: [] }),
}));

import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Switch, Redirect } from 'react-router-dom';

// Simular un PrivateRoute 
const PrivateRoute = ({ component: Component, usuario, allowedTypes, ...rest }) => (
  <Route
    {...rest}
    render={props =>
      usuario && allowedTypes.includes(usuario.Tipo) ? (
        <Component {...props} />
      ) : (
        <Redirect to="/login" />
      )
    }
  />
);

// Mocks de los pantallas a probar:
const Perfil = () => <div>PERFIL CLIENTE</div>;
const DetalleTutor = () => <div>DETALLE TUTOR</div>;
const Resenas = () => <div>RESEÑAS CLIENTE</div>;
const Login = () => <div>LOGIN PAGE</div>;

describe('BRU‑08: Permisos de visibilidad (Cliente)', () => {
  const cliente = { _id: 'u1', Tipo: 'Cliente' };
  const tutor   = { _id: 'u2', Tipo: 'Tutor' };

  function renderWithPath(usuario, path) {
    localStorage.setItem('userLogueado', JSON.stringify(usuario));
    return render(
      <MemoryRouter initialEntries={[path]}>
        <Switch>
          {/* Ruta de login */}
          <Route path="/login" component={Login} />

          {/* Rutas que sólo ve Cliente */}
          <PrivateRoute
            exact
            path="/perfil"
            component={Perfil}
            usuario={usuario}
            allowedTypes={['Cliente']}
          />
          <PrivateRoute
            exact
            path="/detalleTutor/:id"
            component={DetalleTutor}
            usuario={usuario}
            allowedTypes={['Cliente']}
          />
          <PrivateRoute
            exact
            path="/resenas"
            component={Resenas}
            usuario={usuario}
            allowedTypes={['Cliente']}
          />

          {/* Fallback */}
          <Route render={() => <div>NOT FOUND</div>} />
        </Switch>
      </MemoryRouter>
    );
  }

  afterEach(() => {
    cleanup();
  });

  it('Cliente ve perfil, detalleTutor y reseñas', async () => {
    renderWithPath(cliente, '/perfil');
    expect(await screen.findByText('PERFIL CLIENTE')).toBeInTheDocument();

    cleanup();
    renderWithPath(cliente, '/detalleTutor/123');
    expect(await screen.findByText('DETALLE TUTOR')).toBeInTheDocument();

    cleanup();
    renderWithPath(cliente, '/resenas');
    expect(await screen.findByText('RESEÑAS CLIENTE')).toBeInTheDocument();
  });

  it('Tutor es enviado al login si accede a rutas de Cliente', async () => {
    renderWithPath(tutor, '/perfil');
    // En vez de findByText, buscamos todas las ocurrencias:
    const logins1 = await screen.findAllByText('LOGIN PAGE');
    expect(logins1.length).toBeGreaterThanOrEqual(1);

    cleanup();
    renderWithPath(tutor, '/detalleTutor/123');
    const logins2 = await screen.findAllByText('LOGIN PAGE');
    expect(logins2.length).toBeGreaterThanOrEqual(1);

    cleanup();
    renderWithPath(tutor, '/resenas');
    const logins3 = await screen.findAllByText('LOGIN PAGE');
    expect(logins3.length).toBeGreaterThanOrEqual(1);
  });
});