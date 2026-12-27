#!/usr/bin/env python3
"""Plays a WAV file into the microphone of a running emulator started with `-grpc 8554`:

    scripts/emulator-speak.py FILE.wav

Uses the control interface the emulator describes in its own emulator_controller.proto.
Needs grpcio-tools and ffmpeg.
"""
import os, pathlib, subprocess, sys, tempfile

import grpc
from grpc_tools import protoc

RATE = 16_000
lib = pathlib.Path(os.environ["ANDROID_HOME"], "emulator", "lib")
out = tempfile.mkdtemp()
include = str(pathlib.Path(protoc.__file__).parent / "_proto")
if protoc.main(["", f"-I{lib}", f"-I{include}", f"--python_out={out}", f"--grpc_python_out={out}", str(lib / "emulator_controller.proto")]):
    sys.exit("cannot read the emulator's interface")
sys.path.insert(0, out)
import emulator_controller_pb2 as pb
import emulator_controller_pb2_grpc as rpc

pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-ar", str(RATE), "-ac", "1", "-f", "s16le", "-"], capture_output=True, check=True).stdout
pcm += bytes(RATE)  # half a second of silence
fmt = pb.AudioFormat(samplingRate=RATE, channels=pb.AudioFormat.Mono, format=pb.AudioFormat.AUD_FMT_S16)
step = RATE * 2 * 30 // 1000


def packets():
    for i in range(0, len(pcm), step):
        yield pb.AudioPacket(format=fmt, audio=pcm[i : i + step])


# the emulator takes the packets as fast as Android records them
rpc.EmulatorControllerStub(grpc.insecure_channel("127.0.0.1:8554")).injectAudio(packets(), timeout=len(pcm) / RATE / 2 * 2 + 10)
print("  played", sys.argv[1])
