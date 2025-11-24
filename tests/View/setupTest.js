// Añade los matchers de jest-dom 
import '@testing-library/jest-dom';

//Stub para scrollIntoView, JSDOM no implementa:
window.HTMLElement.prototype.scrollIntoView = function() { /* noop */ };

//Ignorar imports de CSS en tests
['.css', '.less', '.sass', '.scss'].forEach(ext => {
  require.extensions[ext] = () => {};
});

// Mock global.fetch para todos los tests de View:
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: async () => ({}),
  })
);

// Cada vez que termine un test, limpiar los mocks (incluido fetch):
afterEach(() => {
  jest.clearAllMocks();
});