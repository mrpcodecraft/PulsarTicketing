import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  validateEmail,
  validateFullName,
  validateOrganizationName,
  validatePasswordComplexity,
  validateSlug,
} from '../src/utils/validation.ts';

describe('Frontend form validation helpers', () => {
  it('validates emails accurately', () => {
    assert.ok(validateEmail(''));
    assert.ok(validateEmail('not-an-email'));
    assert.equal(validateEmail('alice@acme.com'), null);
  });

  it('validates password complexity rules', () => {
    assert.ok(validatePasswordComplexity('', true));
    assert.equal(validatePasswordComplexity('', false), null);
    assert.ok(validatePasswordComplexity('short', true));
    assert.ok(validatePasswordComplexity('NoSpecial1', true));
    assert.equal(validatePasswordComplexity('Str0ng!Pass', true), null);
  });

  it('validates names, organization names, and slugs', () => {
    assert.ok(validateFullName('A'));
    assert.equal(validateFullName('José María'), null);

    assert.ok(validateOrganizationName('X'));
    assert.equal(validateOrganizationName('Acme Corp'), null);

    assert.equal(validateSlug('', false), null);
    assert.ok(validateSlug('', true));
    assert.ok(validateSlug('bad slug!', false));
    assert.equal(validateSlug('acme-support-01', true), null);
  });
});
