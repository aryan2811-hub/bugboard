// Unit tests for duplicate-title detection.
const { keywords, isSimilar, findDuplicates } = require('../src/utils/duplicate');

describe('duplicate detection', () => {
  test('keywords drop stopwords and punctuation', () => {
    expect(keywords('The login button is not working!')).toEqual(['login', 'button', 'work']);
  });

  test('similar titles are detected', () => {
    expect(isSimilar('Login button crashes on submit', 'Login button crash when submitting form')).toBe(true);
    expect(isSimilar('Cart total does not update', 'Cart total not updating after remove')).toBe(true);
  });

  test('different titles are not flagged', () => {
    expect(isSimilar('Login button crashes on submit', 'Profile picture upload is slow')).toBe(false);
    expect(isSimilar('Search returns no results', 'Dark mode text unreadable')).toBe(false);
  });

  test('one shared word is not enough', () => {
    expect(isSimilar('Login page is slow', 'Login button colour wrong')).toBe(false);
  });

  test('findDuplicates returns only similar bugs, best match first', () => {
    const existing = [
      { title: 'Profile page crashes on save' },
      { title: 'Login button crashes on submit' },
      { title: 'Login form button broken' },
    ];
    const result = findDuplicates('Login button crash on submit', existing);
    expect(result[0].title).toBe('Login button crashes on submit');
    expect(result.map((b) => b.title)).not.toContain('Profile page crashes on save');
  });
});
