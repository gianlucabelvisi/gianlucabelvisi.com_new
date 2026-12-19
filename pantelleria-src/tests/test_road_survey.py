"""Run from pantelleria-src with python3 -m unittest discover -s tests."""
import unittest
from road_survey import corrected_ways


class RoadSurveyTest(unittest.TestCase):
    def setUp(self):
        self.ways = [
            {'type': 'way', 'id': i, 'nodes': [1, i], 'tags': {},
             'geometry': [{'lat': 36.82, 'lon': 11.97}, {'lat': 36.82 + i / 1000, 'lon': 11.97}]}
            for i in [2, 3]
        ]

    def test_junction_moves_as_one(self):
        survey = {'nodes': {'1': [36.82003, 11.97]}, 'widths': {'2': 3.2}}
        result = corrected_ways(self.ways, survey)
        for way in result:
            self.assertEqual(way['geometry'][0]['lat'], 36.82003)
        self.assertEqual(result[0]['tags']['width'], 3.2)
        self.assertNotIn('width', result[1]['tags'])
        self.assertEqual(self.ways[0]['geometry'][0]['lat'], 36.82)
        self.assertEqual(result, corrected_ways(result, survey))

    def test_reject_stale_survey(self):
        for nodes, widths in [({'1': [11.97, 36.82]}, {}), ({'4': [36.82, 11.97]}, {}),
                              ({}, {'2': -1}), ({}, {'7': 2.8})]:
            with self.assertRaises(ValueError):
                corrected_ways(self.ways, {'nodes': nodes, 'widths': widths})
