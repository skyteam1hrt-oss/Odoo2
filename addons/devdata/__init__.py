# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

import base64
import logging
from odoo import api, SUPERUSER_ID
from odoo.tools import file_open

_logger = logging.getLogger(__name__)

def _devdata_post_init_hook(env):
    """This hook is executed after the module is installed."""
    _logger.info("Running devdata post-init hook...")
    demo_history = env.ref('devdata.demo_call_history', raise_if_not_found=False)
    if not demo_history:
        _logger.warning("Could not find 'devdata.demo_call_history' record. Skipping artifact creation.")
        return

    if env['call.artifact'].search_count([('res_id', '=', demo_history.id), ('res_model', '=', 'discuss.call.history')]) > 0:
        _logger.info("Demo artifacts already exist for 'devdata.demo_call_history'. Skipping creation.")
        return

    _logger.info("Creating demo artifacts for 'devdata.demo_call_history'...")
    try:
        transcript = file_open('devdata/fixtures/transcript.srt').read()

        with file_open('devdata/fixtures/video.mp4', 'rb') as video_file:
            video = base64.b64encode(video_file.read())

        with file_open('devdata/fixtures/audio.m4a', 'rb') as audio_file:
            audio = base64.b64encode(audio_file.read())

        env['call.artifact'].create([
            {
                'res_id': demo_history.id,
                'res_model': 'discuss.call.history',
                'artifact_type': 'transcript',
                'transcript': transcript,
            },
            {
                'res_id': demo_history.id,
                'res_model': 'discuss.call.history',
                'artifact_type': 'video',
                'video': video,
                'duration': 2*60+41,
            },
            {
                'res_id': demo_history.id,
                'res_model': 'discuss.call.history',
                'artifact_type': 'audio',
                'audio': audio,
                'duration': 2*60+41,
            },
        ])

        # Call 2 has partial recording and transcript
        demo_history_2 = env.ref('devdata.demo_call_history_2', raise_if_not_found=False)
        if demo_history_2 and not env['call.artifact'].search([('res_id', '=', demo_history_2.id), ('res_model', '=', 'discuss.call.history')]):
            _logger.info("Creating partial artifacts for 'devdata.demo_call_history_2'...")

            # Transcript and corresponding audio artifacts  in the start of the call
            env['call.artifact'].create([
                {
                    'res_id': demo_history_2.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'transcript',
                    'transcript': file_open('devdata/fixtures/transcript_from_10_to_20s.srt').read(),
                    'timestamp': 10.0,  # This transcript's content starts at the 10s mark of the call
                }
            ])
            with file_open('devdata/fixtures/audio_from_10_to_20s.m4a', 'rb') as audio_file:
                env['call.artifact'].create([
                    {
                        'res_id': demo_history_2.id,
                        'res_model': 'discuss.call.history',
                        'artifact_type': 'audio',
                        'audio': base64.b64encode(audio_file.read()),
                        'timestamp': 10.0,
                        'duration': 10.0,
                    }
                ])

            # Transcript and corresponding audio artifacts  in the middle of the call
            env['call.artifact'].create([
                {
                    'res_id': demo_history_2.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'transcript',
                    'transcript': file_open('devdata/fixtures/transcript_from_60_to_100s.srt').read(),
                    'timestamp': 60.0,
                }
            ])
            with file_open('devdata/fixtures/audio_from_60_to_100s.m4a', 'rb') as audio_file:
                env['call.artifact'].create([
                    {
                        'res_id': demo_history_2.id,
                        'res_model': 'discuss.call.history',
                        'artifact_type': 'audio',
                        'audio': base64.b64encode(audio_file.read()),
                        'timestamp': 60.0,
                        'duration': 40.0,
                    }
                ])

        # Call 3 with overlapping artifacts
        demo_call_history_3 = env.ref('devdata.demo_call_history_3', raise_if_not_found=False)
        if demo_call_history_3 and not env['call.artifact'].search([('res_id', '=', demo_call_history_3.id), ('res_model', '=', 'discuss.call.history')]):
            _logger.info("Creating partial artifacts for 'devdata.demo_call_history_3'...")
            env['call.artifact'].create([
                {
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'transcript',
                    'transcript': file_open('devdata/fixtures/oxp/00_00-03_00.srt').read(),
                    'timestamp': 0.0,
                },
                {
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'transcript',
                    'transcript': file_open('devdata/fixtures/oxp/15_00-15_30.srt').read(),
                    'timestamp': 15*60,
                },
                {
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'transcript',
                    'transcript': file_open('devdata/fixtures/oxp/23_00-35_00.srt').read(),
                    'timestamp': 23*60,
                },
            ])
            with file_open('devdata/fixtures/oxp/audio_01-01_30_orig.m4a', 'rb') as f:
                env['call.artifact'].create({
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'audio',
                    'audio': base64.b64encode(f.read()),
                    'timestamp': 1*60,
                    'duration': 30,
                })
            with file_open('devdata/fixtures/oxp/audio_05-07_low.m4a', 'rb') as f:
                env['call.artifact'].create({
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'audio',
                    'audio': base64.b64encode(f.read()),
                    'timestamp': 5*60,
                    'duration': 2*60,
                })
            with file_open('devdata/fixtures/oxp/audio_06-07_orig.m4a', 'rb') as f:
                env['call.artifact'].create({
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'audio',
                    'audio': base64.b64encode(f.read()),
                    'timestamp': 6*60,
                    'duration': 1*60,
                })
            with file_open('devdata/fixtures/oxp/video_02-02_30.mp4', 'rb') as f:
                env['call.artifact'].create({
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'video',
                    'video': base64.b64encode(f.read()),
                    'timestamp': 2*60,
                    'duration': 30,
                })
            with file_open('devdata/fixtures/oxp/video_10-12_30_low.mp4', 'rb') as f:
                env['call.artifact'].create({
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'video',
                    'video': base64.b64encode(f.read()),
                    'timestamp': 10*60,
                    'duration': 2*60+30,
                })
            with file_open('devdata/fixtures/oxp/video_11-13.mp4', 'rb') as f:
                env['call.artifact'].create({
                    'res_id': demo_call_history_3.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'video',
                    'video': base64.b64encode(f.read()),
                    'timestamp': 11*60,
                    'duration': 2*60,
                })

        # Call 4 with just a transcript
        demo_call_history_4 = env.ref('devdata.demo_call_history_4', raise_if_not_found=False)
        if demo_call_history_4 and not env['call.artifact'].search([('res_id', '=', demo_call_history_4.id), ('res_model', '=', 'discuss.call.history')]):
            _logger.info("Creating partial artifacts for 'devdata.demo_call_history_4'...")
            env['call.artifact'].create([
                {
                    'res_id': demo_call_history_4.id,
                    'res_model': 'discuss.call.history',
                    'artifact_type': 'transcript',
                    'transcript': file_open('devdata/fixtures/oxp/00_00-03_00.srt').read(),
                    'timestamp': 0.0,
                },
            ])

        _logger.info("Successfully created demo artifacts.")
    except Exception as e:
        _logger.error("Failed to create demo artifacts: %s", e)
