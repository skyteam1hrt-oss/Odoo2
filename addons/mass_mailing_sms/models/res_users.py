# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _, models, modules


class ResUsers(models.Model):
    _inherit = 'res.users'

    def _get_activity_groups(self):
        """Override to split the single 'mailing.mailing' activity group.

        This method intercepts all mass_mailing activities and divides them
        into two distinct groups for the systray:
        - **Email Marketing**: mailings of type 'mail'.
        - **SMS Marketing**: mailings of type 'sms'.
        """
        activity_groups = super()._get_activity_groups()

        # 1. removing mailing.mailing activity group
        to_remove = next((g for g in activity_groups if g.get('model') == 'mailing.mailing'), None)
        if not to_remove:
            return activity_groups

        activity_groups.remove(to_remove)

        # 2. Re-fetch only mailing.mailing activities
        search_limit = self.env['ir.config_parameter'].sudo().get_int('mail.activity.systray.limit') or 1000
        mailing_activities = self.env["mail.activity"].search(
            [
                ("user_id", "=", self.env.uid),
                ("res_model", "=", "mailing.mailing"),
            ],
            order='id desc', limit=search_limit,
        )

        if not mailing_activities:
            return activity_groups

        # 3. Split activities based on the related record's type
        mailing_ids = mailing_activities.mapped('res_id')
        mailings = self.env['mailing.mailing'].browse(mailing_ids)
        type_map = {m.id: m.mailing_type for m in mailings}

        email_activities = mailing_activities.filtered(
            lambda a: a.res_id in type_map and type_map[a.res_id] == 'mail'
        )
        sms_activities = mailing_activities.filtered(
            lambda a: a.res_id in type_map and type_map[a.res_id] == 'sms'
        )

        # 4. Process Email activities
        email_group = super()._divide_activities_in_groups(activities=email_activities)
        email_group = email_group.get('mailing.mailing', {})
        if email_group:
            email_group.update({
                'name': _('Email Marketing'),
                'icon': modules.module.get_module_icon('mass_mailing'),
                'domain': [("active", "in", [True, False]), ("mailing_type", "=", 'mail')],
            })
            activity_groups.append(email_group)

        # 5. Process SMS activities
        sms_group = super()._divide_activities_in_groups(activities=sms_activities)
        sms_group = sms_group.get('mailing.mailing', {})
        if sms_group:
            sms_group.update({
                'name': _('SMS Marketing'),
                'icon': modules.module.get_module_icon('mass_mailing_sms'),
                'domain': [("active", "in", [True, False]), ("mailing_type", "=", 'sms')],
            })
            activity_groups.append(sms_group)

        return activity_groups
