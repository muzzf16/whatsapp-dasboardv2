class Logger {
    constructor(context = 'App') {
        this.context = context;
    }

    _format(level, message, meta = {}) {
        const timestamp = new Date().toISOString();
        const payload = { timestamp, level, context: this.context, message, ...meta };
        return JSON.stringify(payload);
    }

    info(message, meta = {}) {
        console.log(this._format('INFO', message, meta));
    }

    warn(message, meta = {}) {
        console.warn(this._format('WARN', message, meta));
    }

    error(message, meta = {}) {
        console.error(this._format('ERROR', message, meta));
    }

    debug(message, meta = {}) {
        if (process.env.DEBUG === 'true') {
            console.debug(this._format('DEBUG', message, meta));
        }
    }
}

module.exports = Logger;
