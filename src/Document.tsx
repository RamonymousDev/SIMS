import type { ParentProps } from 'solid-js';
import { HydrationScript } from '@solidjs/web';

export default function Document(props: ParentProps) {
  return (
    <html lang="id" data-theme="light">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5f5f7" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000" />
        <title>SIMS</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
