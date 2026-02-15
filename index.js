import Docker from 'dockerode';

const docker = new Docker();

const portBindings = {
    '8000/tcp': [{ HostPort: '' }]
};

let globalContainer = null;

const cleanupContainer = async () => {
    if (globalContainer) {
        try {
            console.log('Cleaning up container...');
            await globalContainer.stop();
            await globalContainer.remove();
            console.log('Container removed.');
        } catch (err) {
            console.error('Error during container cleanup:', err.message);
        }
    }
};


process.on('SIGINT', async () => {
    await cleanupContainer();
    process.exit();
});

process.on('SIGTERM', async () => {
    await cleanupContainer();
    process.exit();
});

process.on('exit', async () => {
    await cleanupContainer();
});

const pullContainer = async () => {
    await docker.pull('opensecurity/mobile-security-framework-mobsf', function (err, stream) {
        if (err) {
            console.error('Error pulling image:', err);
            return;
        }
        if (!stream) {
            console.error('No stream returned from docker.pull.');
            return;
        }
        docker.modem.followProgress(stream, onFinished, onProgress);

        function onFinished(err, output) {
            if (err) {
                console.error('Error during image pull:', err);
                return;
            }
            console.log('Pulled image Successfully!');
            console.log('Creating container...');
            createContainer();
        }
        function onProgress(event) {
            if (event.status === 'Downloading') {
                process.stdout.clearLine(0);
                process.stdout.cursorTo(0);
                process.stdout.write(event.progress);
            } else {
                process.stdout.clearLine(0);
                process.stdout.cursorTo(0);
                process.stdout.write(event.status + "\n");
            }
        }
    });
}

const createContainer = async () => {
    const container = await docker.createContainer({
        Image: 'opensecurity/mobile-security-framework-mobsf',
        AttachStdin: false,
        AttachStdout: true,
        AttachStderr: true,
        Tty: true,
        ExposedPorts: { '8000/tcp': {} },
        HostConfig: {
            PortBindings: {
                '8000/tcp': [{ HostPort: '' }]
            }
        },
        name: `mobsf-site-${Date.now()}`
    });

    await container.start();
    globalContainer = container;

    let assignedPort;
    for (let i = 0; i < 50; i++) {
        await new Promise(resolve => setTimeout(resolve, 100000));

        const data = await container.inspect();

        const portInfo = data.NetworkSettings.Ports?.['8000/tcp'];

        if (portInfo && portInfo.length > 0 && portInfo[0].HostPort) {
            assignedPort = portInfo[0].HostPort;
            console.log(`Container is running on port: ${assignedPort}`);
            break;
        }

        console.log("Waiting for port assignment...");
    }

    if (!assignedPort) {
        console.error("Failed to retrieve assigned port after multiple attempts.");
    }

};



console.log('Pulling image...');
pullContainer();


