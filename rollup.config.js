import typescript from 'rollup-plugin-typescript2';
import resolve from '@rollup/plugin-node-resolve';

export default [
  {
    input: 'src/index.ts',
    output: {
      file: 'public/js/app.js',
      format: 'iife',
      sourcemap: true,
      name: 'gridApp',
    },
    plugins: [typescript(), resolve()],
    context: 'window',
  },
];
