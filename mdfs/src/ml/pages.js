// Page modules of the ML section, keyed by id (only pages marked ready in index.js).
import costLadder from './cost-ladder.js';
import history from './history.js';
import invariances from './invariances.js';
import leastSquares from './least-squares.js';
import overfitting from './overfitting.js';
import neuron from './neuron.js';
import backprop from './backprop.js';

export const mlPages = { 'cost-ladder': costLadder, history, invariances, 'least-squares': leastSquares, overfitting, neuron, backprop };
