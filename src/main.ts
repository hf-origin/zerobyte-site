import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/views.css';
import { startApp } from './app/app';

const root = document.getElementById('app');
if (root) {
  void startApp(root);
}
