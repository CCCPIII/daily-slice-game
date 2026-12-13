import { renderToString } from 'react-dom/server';
import App, { type SliceRoute } from './App';

export function renderPageHtml(route: SliceRoute): string {
  return renderToString(<App initialRoute={route} />);
}
