import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { colors, radii, spacingUnit, typeScale } from './index';

const css = readFileSync(fileURLToPath(new URL('./theme.css', import.meta.url)), 'utf8');

function variable(name: string): string | undefined {
  return new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim();
}

const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

describe('the brand tokens', () => {
  it('has the approved brand colours', () => {
    expect(colors).toMatchObject({
      green: '#0B6B37',
      greenDark: '#08522A',
      greenLight: '#E8F4EC',
      yellow: '#FFC93C',
      ink: '#14201A',
      muted: '#5C6B63',
      background: '#F5F7F4',
      orange: '#C2410C',
    });
  });

  it.each(Object.entries(colors))('gives %s the same value in CSS', (name, value) => {
    expect(variable(`color-${kebab(name)}`)?.toLowerCase()).toBe(value.toLowerCase());
  });

  it.each(Object.entries(radii))('gives the %s radius the same value in CSS', (name, value) => {
    expect(variable(`radius-${name}`)).toBe(`${value}px`);
  });

  it.each(Object.entries(typeScale))('gives the %s text size the same value in CSS', (name, [size, lineHeight]) => {
    expect(variable(`text-${name}`)).toBe(`${size}px`);
    expect(variable(`text-${name}--line-height`)).toBe(String(lineHeight));
  });

  it('uses one spacing unit', () => {
    expect(variable('spacing')).toBe(`${spacingUnit}px`);
  });
});
