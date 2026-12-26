import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';

// La primera carga diferida compila el módulo y puede pasar del segundo por defecto.
configure({ asyncUtilTimeout: 5_000 });
