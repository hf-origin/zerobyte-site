import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/views.css';
import './styles/forms.css';
import './styles/tickets.css';
import './styles/market.css';
import './styles/themes.css';
import './styles/newyear.css';
import { startApp } from './app/app';

const root = document.getElementById('app');
if (root) {
  void startApp(root);
}
