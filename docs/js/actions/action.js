/** What came of doing something: whether it worked, and what to say about it. */
export const success = (text = '', more = {}) => ({ success: true, text, ...more });
export const failure = (text = '', more = {}) => ({ success: false, text, ...more });
