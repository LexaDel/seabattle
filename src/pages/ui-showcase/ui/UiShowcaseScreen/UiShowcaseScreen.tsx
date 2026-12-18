import type { CSSProperties } from 'react';

import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

import { SHOWCASE_BUTTON_GROUPS, SHOWCASE_INPUT_FIXTURES } from '../../../../test/fixtures';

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

      {SHOWCASE_BUTTON_GROUPS.map((group) => (
        <div key={group.id} style={rowStyle}>
          {group.items.map((item) => (
            <Button key={item.label} variant={item.variant} size={item.size} disabled={item.disabled}>
              {item.label}
            </Button>
          ))}
        </div>
      ))}
    </section>

    <section data-testid="input-showcase" style={sectionStyle}>
      <h2>Inputs</h2>

      {SHOWCASE_INPUT_FIXTURES.map((input) => (
        <div key={input.id} style={rowStyle}>
          <Input {...input} />
        </div>
      ))}
    </section>
  </main>
);
