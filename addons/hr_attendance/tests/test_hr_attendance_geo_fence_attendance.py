# Part of Odoo. See LICENSE file for full copyright and licensing details.

import datetime
from odoo.tests.common import tagged, TransactionCase


@tagged('geo_fence_attendance')
class TestGeoFenceAttendance(TransactionCase):

    def setUp(self):
        super().setUp()
        main_partner_id = self.env.ref('base.main_partner')

        self.company = self.env['res.company'].create({
            'name': 'Test Company',
            'geo_fence_attendance': True,
        })

        self.loc1 = self.env['hr.work.location'].create({
            'name': 'Office1',
            'company_id': self.company.id,
            'address_id': main_partner_id.id,
            'workplace_latitude': 19.0760,
            'workplace_longitude': 72.8777,
            'workplace_radius': 5000.0,  # 5km
        })

        self.loc2 = self.env['hr.work.location'].create({
            'name': 'Office2',
            'company_id': self.company.id,
            'address_id': main_partner_id.id,
            'workplace_latitude': 28.7041,
            'workplace_longitude': 77.1025,
            'workplace_radius': 400.0,
        })

        self.loc3 = self.env['hr.work.location'].create({
            'name': 'Office3',
            'company_id': self.company.id,
            'address_id': main_partner_id.id,
            'workplace_latitude': 28.7050,
            'workplace_longitude': 77.1050,
            'workplace_radius': 500.0,
        })

        self.employee = self.env['hr.employee'].create({
            'name': 'John Doe',
            'company_id': self.company.id,
        })

        today_field = f"{datetime.datetime.now().strftime('%A').lower()}_location_id"
        self.employee.write({today_field: self.loc1.id})

    def test_check_in_within_assigned_location(self):
        """Employee checks in within their assigned location radius."""
        geo_information = {
            'latitude': 19.0759,
            'longitude': 72.8776,
        }
        attendance = self.employee._attendance_action_change(geo_information=geo_information)

        self.assertEqual(attendance.attendance_loc_id.id, self.loc1.id)
        self.assertLess(attendance.location_distance, self.loc1.workplace_radius)
        self.assertFalse(attendance.no_existing_location)
        self.assertFalse(attendance.more_than_one_location)
        self.assertFalse(attendance.outside_geo_fence)

    def test_check_in_outside_any_location(self):
        """Employee checks in far away (no nearby work location)."""
        geo_information = {
            'latitude': 23.1931,
            'longitude': 72.6007,
        }
        attendance = self.employee._attendance_action_change(geo_information=geo_information)

        # Should have no valid location found
        self.assertTrue(attendance.no_existing_location)
        self.assertEqual(attendance.attendance_location, "Not Specified")

    def test_check_in_at_other_site(self):
        """Employee is assigned to one site but checks in within another."""
        geo_information = {
            'latitude': 28.7010,
            'longitude': 77.1020,
        }
        attendance = self.employee._attendance_action_change(geo_information=geo_information)

        # Should detect as 'Checked at Other Site' and 'Outside Geo Fence'
        self.assertTrue(attendance.outside_geo_fence)
        self.assertEqual(attendance.attendance_loc_id.id, self.loc2.id)

    def test_check_in_with_multiple_valid_locations(self):
        """Simulate multiple nearby work locations within radius."""
        geo_information = {
            'latitude': 28.7042,
            'longitude': 77.1025,
        }
        attendance = self.employee._attendance_action_change(geo_information=geo_information)

        self.assertTrue(attendance.more_than_one_location)
        self.assertTrue(len(attendance.valid_loc_ids) > 1)
