// Configuración de jest

module.exports = {
  // Usamos Jest Projects para tener dos configuraciones paralelas:
  // - una para los tests de API y base de datos (Node)
  // - otra para los tests de la interfaz (React)
  rootDir: '../',

  projects: [
    {
      displayName: 'BD',
      testEnvironment: 'node',
      // Sólo ejecuta los tests bajo tests/BD
      testMatch: ['<rootDir>/tests/BD/**/*.test.js'],
    },
    {
      displayName: 'View',
      testEnvironment: 'jsdom',
      // Carga matchers como toBeInTheDocument()
      setupFilesAfterEnv: ['<rootDir>/tests/View/setupTest.js'],
      // Permite que Jest procese JSX con Babel
      transform: {
        '^.+\\.(js|jsx)$': 'babel-jest',
      },
      transformIgnorePatterns: [
        '/node_modules/',
        '\\.css$'
      ],
      moduleNameMapper: {
        '^.+\\.(css|less|sass|scss)$': '<rootDir>/tests/View/styleMock.js',
        '^swiper/css$': '<rootDir>/tests/View/styleMock.js',
        '^swiper/css/(.*)$': '<rootDir>/tests/View/styleMock.js'
      },
      moduleFileExtensions: ['js', 'jsx', 'json', 'node'],
      testMatch: ['<rootDir>/tests/View/**/*.test.{js,jsx}'],
      
    },
  ],

  //Para que Jest ocasionalmente reporte cobertura global
  collectCoverage: false,
  coverageDirectory: '<rootDir>/coverage',
};