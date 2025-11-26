# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo.tools.translate import LazyGettext


class NoTranslation(str):
    """Indicate that this string doesn't require translations."""
    __slots__ = ()


def check_lazy_translate(values):
    """Check that the values can be lazily translated or doesn't need to be translated."""
    if not values:
        return True
    if not isinstance(values, list):
        values = [values]
    return all(isinstance(value, (LazyGettext, NoTranslation)) for value in values)
