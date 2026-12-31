"""python test_build_board.py: only one board has the turn, and a killed one gives it up."""
import subprocess
import sys
import time

CHILD = "import build_board as b, time; turn = b.wait_turn(); print('OPEN', flush=True); time.sleep(30)"


def start():
    return subprocess.Popen([sys.executable, "-c", CHILD], cwd=sys.path[0], stdout=subprocess.PIPE, text=True)


first = start()
assert first.stdout.readline() == "OPEN\n", "close any open board first"
second = start()
try:
    assert second.stdout.readline().startswith("WAITING")
    time.sleep(1.5)
    first.kill()
    killed = time.time()
    assert second.stdout.readline() == "OPEN\n"
    assert time.time() - killed < 5
finally:
    first.kill()
    second.kill()
print("ok")
