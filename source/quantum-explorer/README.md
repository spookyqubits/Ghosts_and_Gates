# Quantum Explorer
Run the [public playground](https://spookyqubits.com/labs/quantum-explorer/) or build your own offline copy. The optics and Bell games use local browser simulations. The Delft comparison uses a published experimental total.

From this directory, build and test with Python 3 and Node.js:

```sh
python3 build.py --game quantum-explorer --output build
node --test verification/*.test.cjs
```

Open `build/quantum-explorer/index.html` in a browser. All controls and plots run offline. The filter model applies Malus’s law at each step. The Bell model samples independent switches and joint polarization outcomes with adjustable visibility.
