import type { CSSProperties } from 'react';

import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

const containerStyle: CSSProperties = {
  padding: '24px',
  maxWidth: '800px',
  margin: '0 auto',
};

const sectionStyle: CSSProperties = {
  marginBottom: '48px',
};

const rowStyle: CSSProperties = {
  display: 'flex',
  gap: '16px',
  alignItems: 'center',
  marginBottom: '16px',
  flexWrap: 'wrap',
};

export const UiShowcaseScreen = () => (
  <main style={containerStyle}>
    <h1>UI Showcase</h1>

    <section data-testid="button-showcase" style={sectionStyle}>
      <h2>Buttons</h2>

      <div style={rowStyle}>
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="link">Link</Button>
      </div>

      <div style={rowStyle}>
        <Button size="small">Small</Button>
        <Button size="medium">Medium</Button>
        <Button size="large">Large</Button>
      </div>

      <div style={rowStyle}>
        <Button disabled>Disabled</Button>
        <Button variant="primary" disabled>
          Disabled primary
        </Button>
      </div>
    </section>

    <section data-testid="input-showcase" style={sectionStyle}>
      <h2>Inputs</h2>

      <div style={rowStyle}>
        <Input placeholder="Plain" />
      </div>

      <div style={rowStyle}>
        <Input label="With label" placeholder="Value" />
      </div>

      <div style={rowStyle}>
        <Input label="With hint" hint="This is a hint" />
      </div>

      <div style={rowStyle}>
        <Input label="With error" error="This is an error" />
      </div>

      <div style={rowStyle}>
        <Input label="Disabled" disabled />
      </div>
    </section>
  </main>
);
