"""Small, repeatable survey corrections upstream of terrain, masks and meshes."""
import math


def corrected_ways(elements, survey):
    """Use absolute WGS84 positions for shared nodes, widths in metres by OSM way."""
    nodes, widths = survey['nodes'], survey['widths']
    if not nodes and not widths:
        return elements
    pending_nodes, pending_ways = set(nodes), set(widths)
    result = []
    for way in elements:
        if way['type'] != 'way':
            result.append(way)
            continue
        key = str(way['id'])
        if key in widths:
            width = widths[key]
            if type(width) not in (int, float) or not 0 < width < 100:
                raise ValueError(f'Invalid width for way {key}')
            way = dict(way, tags={**way['tags'], 'width': width})
            pending_ways.discard(key)
        ids = list(map(str, way.get('nodes', [])))
        if any(node in nodes for node in ids):
            geometry = list(way['geometry'])
            if len(ids) != len(geometry):
                raise ValueError(f'Missing geometry for way {key}')
            for i, node in enumerate(ids):
                if node not in nodes:
                    continue
                lat, lon = nodes[node]
                old = geometry[i]
                # Detect stale IDs or reversed latitude/longitude before rebuilding.
                shift = math.hypot((old['lat'] - lat) * 111000, (old['lon'] - lon) * 89000)
                if not shift <= 40:
                    raise ValueError(f'Check node {node} displacement of {shift:.1f} m')
                geometry[i] = {'lat': lat, 'lon': lon}
                pending_nodes.discard(node)
            way = dict(way, geometry=geometry)
        result.append(way)
    if pending_nodes or pending_ways:
        raise ValueError(f'Unmatched survey IDs: nodes {pending_nodes}, ways {pending_ways}')
    return result
