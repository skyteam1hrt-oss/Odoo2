from odoo import api, models
from odoo.orm.types import Self


class DummyMethods:
    def one_arg(self, a: int) -> int:
        """
        A simple dummy identity function.

        :param int a: an int.
        :returns: an int.
        :rtype: int
        """
        return a

    one_arg.expected = {
        "signature": "(a) -> int",
        "parameters": {
            "a": {"annotation": "int", "doc": "<p>an int.</p>"},
        },
        "return": {"annotation": "int", "doc": "<p>an int.</p>"},
        "doc": """
        <div class="document">
        <p>A simple dummy identity function.</p>
        </div>""",
    }

    def multiple_args_and_error(self, a: int, b: list[int]) -> int:
        """
        Another dummy function.

        :param int a: an int.
        :param list[int] b: a list of int.
        :raises ValueError: raise an error if `a` is greater than `len(b)`.
        :returns: returns the element of `b` at index `a`.
        :rtype: int
        """
        return a

    multiple_args_and_error.expected = {
        "signature": "(a, b) -> int",
        "parameters": {
            "a": {"annotation": "int", "doc": "<p>an int.</p>"},
            "b": {"annotation": "list[int]", "doc": "<p>a list of int.</p>"},
        },
        'raise': {'ValueError': '<p>raise an error if <cite>a</cite> is greater than <cite>len(b)</cite>.</p>'},
        "return": {"annotation": "int", "doc": "<p>returns the element of <cite>b</cite> at index <cite>a</cite>.</p>"},
        "doc": """
        <div class="document">
        <p>Another dummy function.</p>
        </div>""",
    }

    def docstring_but_no_hints(self, a, b):
        """
        :param a: an A
        :param b: a B
        """
        pass

    docstring_but_no_hints.expected = {
        "signature": "(a, b)",
        "parameters": {"a": {}, "b": {}},
        "doc": """
        <div class="document">
        <table class="docinfo" frame="void" rules="none">
        <col class="docinfo-name" />
        <col class="docinfo-content" />
        <tbody valign="top">
        <tr class="param-a field"><th class="docinfo-name">param a:</th><td class="field-body">an A</td>
        </tr>
        <tr class="param-b field"><th class="docinfo-name">param b:</th><td class="field-body">a B</td>
        </tr>
        </tbody>
        </table>
        </div>""",
    }

    def no_docstring_but_hints(self, a: int) -> int:
        return a

    no_docstring_but_hints.expected = {
        "signature": "(a) -> int",
        "parameters": {"a": {"annotation": "int"}},
        "return": {"annotation": "int"},
    }

    # the cls param should be stripped away
    @classmethod
    def class_method(cls, a):
        """
        :param a: an A
        """
        pass

    class_method.expected = {
        "signature": "(a)",
        "parameters": {"a": {}},
        "doc": """
        <div class="document">
        <table class="docinfo" frame="void" rules="none">
        <col class="docinfo-name" />
        <col class="docinfo-content" />
        <tbody valign="top">
        <tr class="param-cls field"><th class="docinfo-name">param cls:</th><td class="field-body"></td>
        </tr>
        <tr class="param-a field"><th class="docinfo-name">param a:</th><td class="field-body">an A</td>
        </tr>
        </tbody>
        </table>
        </div>""",
    }

    # the self param should be stripped away
    def self_method(self, a):
        """
        :param self:
        :param a: an A
        """
        pass

    self_method.expected = {
        "signature": "(a)",
        "parameters": {"a": {}},
        "doc": """
        <div class="document">
        <table class="docinfo" frame="void" rules="none">
        <col class="docinfo-name" />
        <col class="docinfo-content" />
        <tbody valign="top">
        <tr class="param-self field"><th class="docinfo-name">param self:</th><td class="field-body"></td>
        </tr>
        <tr class="param-a field"><th class="docinfo-name">param a:</th><td class="field-body">an A</td>
        </tr>
        </tbody>
        </table>
        </div>""",
    }

    # BaseModel should be replaced by list[int]
    def returns_base_model(self) -> models.BaseModel:
        """
        :rtype: BaseModel
        """
        return object.__new__(models.BaseModel)

    returns_base_model.expected = {
        "signature": "() -> list[int]",
        "parameters": {},
        "return": {"annotation": "list[int]"},
        "doc": """
        <div class="document">
        <table class="docinfo" frame="void" rules="none">
        <col class="docinfo-name" />
        <col class="docinfo-content" />
        <tbody valign="top">
        <tr class="rtype field"><th class="docinfo-name">rtype:</th><td class="field-body">BaseModel</td>
        </tr>
        </tbody>
        </table>
        </div>""",
    }

    # Model should be replaced by list[int]
    def returns_model(self) -> models.Model:
        """
        :rtype: Model
        """
        return object.__new__(models.Model)

    returns_model.expected = {
        "signature": "() -> list[int]",
        "parameters": {},
        "return": {"annotation": "list[int]"},
        "doc": """
        <div class="document">
        <table class="docinfo" frame="void" rules="none">
        <col class="docinfo-name" />
        <col class="docinfo-content" />
        <tbody valign="top">
        <tr class="rtype field"><th class="docinfo-name">rtype:</th><td class="field-body">Model</td>
        </tr>
        </tbody>
        </table>
        </div>""",
    }

    # Self should be replaced by list[int]
    def returns_self(self) -> Self:
        """
        :rtype: Self
        """
        return self

    returns_self.expected = {
        "signature": "() -> list[int]",
        "parameters": {},
        "return": {"annotation": "list[int]"},
        "doc": """
        <div class="document">
        <table class="docinfo" frame="void" rules="none">
        <col class="docinfo-name" />
        <col class="docinfo-content" />
        <tbody valign="top">
        <tr class="rtype field"><th class="docinfo-name">rtype:</th><td class="field-body">Self</td>
        </tr>
        </tbody>
        </table>
        </div>""",
    }

    @api.model
    def api_model_decorator(self):
        pass

    api_model_decorator.expected = {"api": ["model"], "parameters": {}, "signature": "()"}

    @api.readonly
    def api_readonly_decorator(self):
        pass

    api_readonly_decorator.expected = {"api": ["readonly"], "parameters": {}, "signature": "()"}

    @api.model
    @api.readonly
    def multiple_decorators(self):
        pass

    multiple_decorators.expected = {"signature": "()", "parameters": {}, "api": ["model", "readonly"]}

    def bulletpoints(self):
        """
        Some bulletpoints:

        * beep
        * boop

        a bit more text
        """
        pass

    bulletpoints.expected = {
        "signature": "()",
        "parameters": {},
        "doc": """
        <div class="document">
        <p>Some bulletpoints:</p>
        <ul class="simple">
        <li>beep</li>
        <li>boop</li>
        </ul>
        <p>a bit more text</p>
        </div>""",
    }
