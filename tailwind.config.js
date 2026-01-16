/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./src/**/*.{html,ts}",
    ],
    theme: {
        extend: {
            colors: {
                // Custom colors if any
            },
            fontFamily: {
                'sans': ['Tajawal', 'ui-sans-serif', 'system-ui'],
                'cairo': ['Cairo', 'sans-serif'],
            }
        },
    },
    plugins: [],
    darkMode: 'class',
}
