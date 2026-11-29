Check for Node.js
Test-Path "C:\Program Files\nodejs\node.exe"

True — Node.js exists in the default installation folder.
False — Node.js wasn't found in that folder.

If you get True
Run this command:
& "C:\Program Files\nodejs\node.exe" server.js

If the dependencies haven't been installed, you'll need to run:
& "C:\Program Files\nodejs\npm.cmd" install

LocalHost:3000 should now be launched.

render Link https://retro-tic.onrender.com/
