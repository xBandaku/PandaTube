import { showPopup } from '/options/options.js';

let picker, button;

class ColorPickerButton extends HTMLButtonElement {
    constructor() {
        super();

        this.action = openPicker;

        const checker = document.createElement('div');
        const selectedColor = document.createElement('div');
        checker.classList.add('checker');
        selectedColor.classList.add('selectedColor');
        this.append(checker, selectedColor);

        let value = this.value;

        selectedColor.style.background = value;

        Object.defineProperty(this, 'value', {
            get() {
                return value;
            },
            set(arg) {
                value = arg;
                selectedColor.style.background = arg;
            },
            configurable: true
        });
    }
}

function openPicker() {
    button = this;

    picker = document.createElement('div');
    picker.id = 'colorPicker';
    picker.setAttribute('tabindex', '-1');

    const hueTrack = document.body.dir == 'ltr'
        ? 'hsl(0, 100%, 50%), hsl(60, 100%, 50%), hsl(120, 100%, 50%), hsl(180, 100%, 50%), hsl(240, 100%, 50%), hsl(300, 100%, 50%), hsl(0, 100%, 50%)'
        : 'hsl(0, 100%, 50%), hsl(300, 100%, 50%), hsl(240, 100%, 50%), hsl(180, 100%, 50%), hsl(120, 100%, 50%), hsl(60, 100%, 50%), hsl(0, 100%, 50%)';

    picker.append(
        colorSliderRow('0', '360', undefined, hueTrack),
        colorSliderRow('0', '100'),
        colorSliderRow('0', '100'),
        colorSliderRow('0', '1', '0.01', undefined, true)
    );

    const hslaInput = document.createElement('input');
    hslaInput.className = 'hsla button';
    hslaInput.type = 'text';
    hslaInput.pattern = '(\\d+|\\d+\\.\\d+|\\.\\d+), (\\d+|\\d+\\.\\d+|\\.\\d+)%, (\\d+|\\d+\\.\\d+|\\.\\d+)%, (\\d+|\\d+\\.\\d+|\\.\\d+)$';
    hslaInput.spellcheck = false;
    picker.appendChild(hslaInput);

    picker.addEventListener('input', function (e) {
        e.stopPropagation();
        updateUI(e.target);
    });

    picker.addEventListener('change', function() {
        button.dispatchEvent(new Event('input', {
            bubbles: true
        }));
    });

    updateUI(button);
    showPopup(picker, button);
}

function colorSliderRow(min, max, step, trackColor, withChecker) {
    const row = document.createElement('div');
    if (trackColor) row.style.setProperty('--trackColor', 'linear-gradient(to right, ' + trackColor + ')');
    if (withChecker) {
        const track = document.createElement('div');
        track.className = 'track checker';
        row.appendChild(track);
    }
    const gradient = document.createElement('div');
    gradient.className = 'gradient';
    const input = document.createElement('input');
    input.min = min;
    input.max = max;
    if (step) input.step = step;
    input.type = 'range';
    row.append(gradient, input);
    return row;
}

let hsl;
function updateUI(obj) {
    hsl = [];

    if (obj.type == 'range') {
        for (let i = 0; i < 4; i++) {
            hsl.push(picker.children[i].lastElementChild.value);
        }
    } else {
        if (obj.validity?.valid == false) return;
        hsl = obj.value.match(/\.\d+|\d+\.\d+|\d+/g);

        for (let i = 0; i < 4; i++) {
            picker.children[i].lastElementChild.value = hsl[i];
        }
    }

    button.value = `hsla(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%, ${hsl[3]})`;

    picker.children[1].style.setProperty('--trackColor', `linear-gradient(to right, ${document.body.dir == 'rtl' ? `hsl(${hsl[0]}, 100%, ${hsl[2]}%), hsl(${hsl[0]}, 0%, ${hsl[2]}%)` : `hsl(${hsl[0]}, 0%, ${hsl[2]}%), hsl(${hsl[0]}, 100%, ${hsl[2]}%)`}`);
    picker.children[2].style.setProperty('--trackColor', `linear-gradient(to right, ${document.body.dir == 'rtl' ? `hsla(0, 0%, 100%), hsl(${hsl[0]}, ${hsl[1]}%, 50%), hsl(0, 0%, 0%)` : `hsl(0, 0%, 0%), hsl(${hsl[0]}, ${hsl[1]}%, 50%), hsla(0, 0%, 100%))`}`);
    picker.children[3].style.setProperty('--trackColor', `linear-gradient(to right, ${document.body.dir == 'rtl' ? `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%), hsla(0, 0%, 0%, 0)` : `hsla(0, 0%, 0%, 0), hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`}`);
    picker.lastElementChild.value = `${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%, ${hsl[3]}`;
}

customElements.define('color-picker', ColorPickerButton, { extends: 'button' });