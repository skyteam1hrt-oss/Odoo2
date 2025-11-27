import { describe, test, expect, beforeEach } from "@odoo/hoot";
import { mountView, defineModels, models,  } from "@web/../tests/web_test_helpers";
import { defineResourceModels } from "./resource_test_helpers"
import { ResourceResource } from "./mock_server/mock_models/resource_resource";

describe.current.tags("desktop");

class User extends models.Model {
    _name = "res.users";
    has_group() {
        return true;
    }
}

defineModels([User]);
defineResourceModels();

beforeEach(() => {
    User._records = [
        {
            id: 7,
        },
    ];
    ResourceResource._records = [
        {
            id: 1,
            name: "admin",
            resource_type: "user",
        },
        {
            id: 2,
            name: "crane",
            resource_type: "material",
        },
    ];
});

test("Check the resource avatar icon", async () => {
    await mountView({
        resModel: 'resource.resource',
        type: "list",
        arch: `<list>
                    <field name="avatar_128" widget="resource_avatar" options="{'size': [24, 24], 'img_class': 'rounded-3'}" nolabel="1"/>
                    <field name="name"/>
                </list>`,
    });

    expect(".img").toHaveCount(1);
    expect(".fa-wrench").toHaveCount(1);
});
