#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Safely rebuild BOTH extra animation groups onto the canonical 41-clip GLBs in order:
1) tools/inject_battle_clips.py  -> restores pre_battle backup (41) + appends 9 cb_ sword clips (50)
2) tools/ajian_retarget.py       -> restores pre_ajian backup (50 with cb_) + appends 10 aj_ clips (60)

Never run inject_battle_clips.py alone after aj_* exist, as it would reset GLBs to 50 clips.
"""
import os
import sys
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))

def main():
    gids = [a for a in sys.argv[1:] if a.isdigit()]
    for script in ('inject_battle_clips.py', 'ajian_retarget.py'):
        cmd = [sys.executable, os.path.join(HERE, script)] + gids
        print('Running:', ' '.join(cmd), flush=True)
        subprocess.check_call(cmd, cwd=os.path.abspath(os.path.join(HERE, '..')))

if __name__ == '__main__':
    main()
